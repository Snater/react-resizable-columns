import { Resizable } from "react-resizable";
import { type KeyboardEvent, useCallback, useRef } from "react";

import "./Table.css";
import { useResizableColumns } from "../useResizableColumns";
import { type ColumnDefinition, DEFAULT_MIN_WIDTH } from "./Table";

const KEY_RESIZING_STEP = 10;

type TableHeaderProps = Pick<
    ReturnType<typeof useResizableColumns>,
    "onResize" | "onResizeStart" | "onResizeStop" | "updateWidth"
> & {
    columnDefinition: ColumnDefinition;
    resizable?: boolean
    width: number
}

export default function TableHeader({
    columnDefinition,
    onResize,
    onResizeStart,
    onResizeStop,
    resizable = false,
    updateWidth,
    width,
}: TableHeaderProps) {
    const thRef = useRef<HTMLTableCellElement>(null);

    const handleKeyDown = useCallback((event: KeyboardEvent) => {
        if (event.key === "ArrowLeft") {
            updateWidth(columnDefinition.id, width - KEY_RESIZING_STEP);
        } else if (event.key === "ArrowRight") {
            updateWidth(columnDefinition.id, width + KEY_RESIZING_STEP);
        }
    }, [columnDefinition.id, updateWidth, width]);

    const header = (
        <th className="resizable-th" ref={thRef}>
            {columnDefinition.title}
        </th>
    );

    if (!resizable) {
        return header;
    }

    return (
        <Resizable
            axis="x"
            handle={(
                <div
                    aria-label={`Resize column: ${columnDefinition.title}`}
                    aria-orientation="vertical"
                    aria-valuemin={columnDefinition.minWidth ?? DEFAULT_MIN_WIDTH}
                    aria-valuenow={width}
                    className="handle"
                    onKeyDown={handleKeyDown}
                    role="separator"
                    tabIndex={0}
                />
            )}
            maxConstraints={[1000, -1]}
            minConstraints={[columnDefinition.minWidth ?? DEFAULT_MIN_WIDTH, -1]}
            onResize={(event, { node }) => {
                onResize(event, columnDefinition.id, thRef, node);
            }}
            onResizeStart={onResizeStart}
            onResizeStop={(event, { node }) => {
                onResizeStop(event, columnDefinition.id, thRef, node);
            }}
            width={width}
        >
            {header}
        </Resizable>
    );
}