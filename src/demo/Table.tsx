import { useMemo } from "react";

import "./Table.css";
import TableHeader from "./TableHeader";
import {
    useResizableColumns,
    type ColumnDefinition as ColumnWidthDefinition,
} from "../useResizableColumns";

export const DEFAULT_MIN_WIDTH = 150;

export type ColumnDefinition = ColumnWidthDefinition & {
    title: string
}

type Row = string[]

type TableProps = {
    columnDefinitions: ColumnDefinition[]
    data: Row[]
    noWrap?: boolean
}

export default function Table({
    columnDefinitions,
    data,
    noWrap = false,
}: TableProps) {

    const columnWidthDefinitions = useMemo(() => (
        columnDefinitions.map(columnDefinition => ({
            id: columnDefinition.id,
            defaultWidth: columnDefinition.defaultWidth,
            minWidth: columnDefinition.minWidth,
        }))
    ), [columnDefinitions]);

    const {
        colGroupWidths,
        containerRef,
        guideRef,
        onResize,
        onResizeStart,
        onResizeStop,
        updateWidth,
        widths,
    } = useResizableColumns(columnWidthDefinitions, {defaultMinWidth: DEFAULT_MIN_WIDTH});

    return (
        <div className="container" ref={containerRef}>
            <div className="guide" ref={guideRef} />
            <table className="resizable-table">
                {colGroupWidths && (
                    <colgroup>
                        {colGroupWidths.map((width, i) => (
                            <col key={i} style={{ width }} />
                        ))}
                    </colgroup>
                )}
                <thead>
                    <tr>
                        {columnDefinitions.map((columnDefinition, i) => (
                            <TableHeader
                                key={columnDefinition.id}
                                columnDefinition={columnDefinition}
                                onResize={onResize}
                                onResizeStart={onResizeStart}
                                onResizeStop={onResizeStop}
                                resizable={i < columnDefinitions.length - 1}
                                updateWidth={updateWidth}
                                width={widths[columnDefinition.id]}
                            />
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {data.map((row, i) => (
                        <tr key={i}>
                            {row.map((content, i) => (
                                <td key={i} className={noWrap ? "nowrap" : undefined}>
                                    {content}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}