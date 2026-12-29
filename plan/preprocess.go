// SPDX-FileCopyrightText: Contributors to the Gardener project
// SPDX-License-Identifier: Apache-2.0

package plan

import (
	"time"

	"github.com/prometheus/prometheus/promql"
	"github.com/prometheus/prometheus/promql/parser"
)

const noStepSubqueryInterval = time.Minute

func preprocess(expr parser.Expr, mode executionMode) (parser.Expr, error) {
	start, end, step := mode.start, mode.end, mode.step
	if !mode.isRange {
		start, end, step = mode.ts, mode.ts, 0
	}

	preprocessed, err := promql.PreprocessExpr(expr, start, end, step)
	if err != nil {
		return nil, err
	}

	parser.Inspect(preprocessed, func(node parser.Node, _ []parser.Node) error {
		switch n := node.(type) {
		case *parser.VectorSelector:
			dropDurationExprsVectorSelector(n)
		case *parser.MatrixSelector:
			dropDurationExprsMatrixSelector(n)
		case *parser.SubqueryExpr:
			dropDurationExprsSubquery(n)
			setDefaultSubqueryStep(n)
		}
		return nil
	})

	return preprocessed, nil
}

func dropDurationExprsVectorSelector(e *parser.VectorSelector) {
	e.OriginalOffsetExpr = nil
}

func dropDurationExprsMatrixSelector(e *parser.MatrixSelector) {
	e.RangeExpr = nil
}

func dropDurationExprsSubquery(e *parser.SubqueryExpr) {
	e.OriginalOffsetExpr, e.StepExpr, e.RangeExpr = nil, nil, nil
}

func setDefaultSubqueryStep(e *parser.SubqueryExpr) {
	if e.Step == 0 {
		e.Step = noStepSubqueryInterval
	}
}
