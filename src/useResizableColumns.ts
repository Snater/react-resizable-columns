import {
    type RefObject,
    type SyntheticEvent,
    useCallback,
    useLayoutEffect,
    useMemo,
    useRef,
    useState
} from "react";

const DEFAULT_OPTIONS: Required<ResizableColumnsOptions> = {
    defaultMinWidth: 150,
    doubleClickDetectionTimeout: 250,
}


export interface ColumnDefinition {
    id: string;
    defaultWidth?: number
    minWidth?: number
}

export interface ResizableColumnsOptions {
    defaultMinWidth?: number
    doubleClickDetectionTimeout?: number
}

function mapColumnWidthsToContainerWidth(
    columns: ColumnDefinition[],
    containerWidth: number,
    defaultMinWidth: number
) {
    const widths: Record<string, number> = {};

    let usedWidth = 0;
    const flexible: ColumnDefinition[] = [];

    for (const col of columns) {
        if (col.defaultWidth) {
            widths[col.id] = col.defaultWidth;
            usedWidth += col.defaultWidth;
        } else {
            flexible.push(col);
        }
    }

    const remaining = containerWidth - usedWidth;
    const perColumn = remaining / flexible.length;

    for (const col of flexible) {
        widths[col.id] = Math.max(perColumn, col.minWidth ?? defaultMinWidth);
    }

    return widths;
}

export function useResizableColumns(
    columnDefinitions: ColumnDefinition[],
    options: ResizableColumnsOptions = DEFAULT_OPTIONS
) {
    const fullOptions = {...DEFAULT_OPTIONS, ...options};

    const [widths, setWidths] = useState<Record<string, number>>({});
    const [colGroupWidths, setColGroupWidths] = useState<string[]>();

    const guideRef = useRef<HTMLDivElement | null>(null);
    const containerRef = useRef<HTMLDivElement>(null);

    const doubleClickDetectionTimeoutRef = useRef<number | null>(null);
    const isDoubleClickRef = useRef(false);
    const didDragRef = useRef(false);
    const columnIdsRef = useRef('');
    const prevDefaultWidthsRef = useRef<Record<string, number | undefined>>({});

    const [containerWidthVersion, setContainerWidthVersion] = useState(0);

    useLayoutEffect(() => {
        if (!containerRef.current) {
            return;
        }

        const observer = new ResizeObserver(() => {
            setContainerWidthVersion(v => v + 1);
        });

        observer.observe(containerRef.current);

        return () => {
            observer.disconnect();
        }
    }, []);

    /**
     * Only resets widths when the set of column IDs changes (columns added/removed), not when
     * defaultWidth values change due to width persistence writes - that would undo overflow state.
     *
     * Re-initializes widths only when:
     * - Column IDs change (columns added/removed), or
     * - A column's defaultWidth goes from defined to undefined - this is the settings-reset case.
     *
     * Width persistence writes (defined -> defined) are ignored to preserve overflow state.
     */
    useLayoutEffect(() => {
        if (!containerRef.current) {
            return;
        }

        const columnIds = columnDefinitions
            .map(columnDefinition => columnDefinition.id)
            .join('\0');

        if (columnIds === columnIdsRef.current) {
            const isReset = columnDefinitions.some(col => (
                prevDefaultWidthsRef.current[col.id] !== undefined && col.defaultWidth === undefined
            ));

            prevDefaultWidthsRef.current = Object.fromEntries(
                columnDefinitions.map(col => [col.id, col.defaultWidth])
            );

            if (!isReset) {
                return;
            }
        } else {
            columnIdsRef.current = columnIds;
            prevDefaultWidthsRef.current = Object.fromEntries(
                columnDefinitions.map(col => [col.id, col.defaultWidth])
            );
        }

        const width = containerRef.current.offsetWidth;

        setWidths(mapColumnWidthsToContainerWidth(
            columnDefinitions,
            width,
            fullOptions.defaultMinWidth
        ))
    }, [columnDefinitions, fullOptions.defaultMinWidth]);

    const updateWidths = (columnWidths: Record<string, number>) => {
        setWidths((widths) => ({
            ...widths,
            ...columnWidths,
        }));
    }

    const getColumnDefinition = useCallback((id: string) => (
        columnDefinitions.find((colDef) => colDef.id === id)
    ), [columnDefinitions]);

    /**
     * Repositions the guide.
     */
    const onResize = useCallback((
        event: SyntheticEvent,
        id: string,
        thRef: RefObject<HTMLTableCellElement | null>,
        handle?: HTMLElement
    ) => {
        didDragRef.current = true;

        if (handle) {
            document.documentElement.classList.add("col-resize");
            handle.style.visibility = "hidden";
        }

        // Abort double click detecting, since the user started resizing (moving the cursor)
        if (doubleClickDetectionTimeoutRef.current) {
            clearTimeout(doubleClickDetectionTimeoutRef.current);
            doubleClickDetectionTimeoutRef.current = null;
        }

        if (
            !("clientX" in event && typeof event.clientX === "number")
            || !thRef.current
            || !containerRef.current
            || !guideRef.current
        ) {
            return;
        }

        const containerOffset = containerRef.current.getBoundingClientRect().left;
        const cursorOffset = event.clientX - containerOffset;
        const columnOffset = thRef.current.getBoundingClientRect().left;
        const leftBoundary = columnOffset + (getColumnDefinition(id)?.minWidth ?? fullOptions.defaultMinWidth);
        const rightBoundary = containerRef.current.getBoundingClientRect().right;

        if (event.clientX >= leftBoundary && event.clientX < rightBoundary) {
            guideRef.current.style.left = cursorOffset.toString() + "px";
        }
    }, [fullOptions.defaultMinWidth, getColumnDefinition]);

    const updateWidth = useCallback((id: string, width: number) => {
        if (!containerRef.current) {
            return;
        }

        const tableWidth = containerRef.current.getBoundingClientRect().width;
        const columnDefinition = getColumnDefinition(id);
        const columnMinWidth = columnDefinition?.minWidth ?? fullOptions.defaultMinWidth;
        const newColumnWidth = Math.max(width, columnMinWidth);

        const lastColumnDefinition = columnDefinitions[columnDefinitions.length - 1];

        if (!lastColumnDefinition) {
            updateWidths({ [id]: newColumnWidth });
            return;
        }

        if (id === lastColumnDefinition.id) {
            updateWidths({ [id]: newColumnWidth });
            return;
        }

        const lastColumnMinWidth = lastColumnDefinition.minWidth ?? fullOptions.defaultMinWidth;

        // Sum all non-last columns, substituting the new width for the resized column.
        // Reading widths[lastCol] is intentionally avoided: in auto (non-overflow) mode its
        // stored value is stale and does not reflect the actual rendered width.
        const nonLastSum = columnDefinitions.slice(0, -1).reduce((acc, colDef) => {
            return acc + (colDef.id === id ? newColumnWidth : (widths[colDef.id] ?? 0));
        }, 0);

        // Last column fills whatever remains; overflow is created when that remainder would fall
        // below its minimum width.
        const newLastColumnWidth = Math.max(tableWidth - nonLastSum, lastColumnMinWidth);

        updateWidths({
            [id]: newColumnWidth,
            [lastColumnDefinition.id]: newLastColumnWidth,
        });
    }, [columnDefinitions, fullOptions.defaultMinWidth, getColumnDefinition, widths]);

    /**
     * Detects double clicks.
     */
    const onResizeStart = useCallback(() => {
        didDragRef.current = false;

        if (doubleClickDetectionTimeoutRef.current) {
            clearTimeout(doubleClickDetectionTimeoutRef.current);
            doubleClickDetectionTimeoutRef.current = null;
            isDoubleClickRef.current = true;
            return;
        }

        isDoubleClickRef.current = false;

        doubleClickDetectionTimeoutRef.current = window.setTimeout(() => {
            if (doubleClickDetectionTimeoutRef.current) {
                doubleClickDetectionTimeoutRef.current = null;
            }
        }, fullOptions.doubleClickDetectionTimeout);
    }, [fullOptions.doubleClickDetectionTimeout]);

    /**
     * Commits the changed width.
     */
    const onResizeStop = useCallback((
        event: SyntheticEvent,
        id: string,
        thRef: RefObject<HTMLTableCellElement | null>,
        handle: HTMLElement,
    ) => {
        document.documentElement.classList.remove("col-resize");
        handle.style.visibility = "visible";

        if (guideRef.current) {
            guideRef.current.style.left = "-99999px";
        }

        const columnDefinition = getColumnDefinition(id);
        const minWidth = columnDefinition?.minWidth ?? fullOptions.defaultMinWidth;

        if (isDoubleClickRef.current) {
            isDoubleClickRef.current = false;
            return updateWidth(id, minWidth);
        }

        if (!didDragRef.current) {
            return;
        }

        if (
            !(event instanceof MouseEvent)
            || !thRef.current
            || !containerRef.current
        ) {
            return;
        }

        const containerOffset = containerRef.current.getBoundingClientRect().left;
        const cursorOffset = event.clientX - containerOffset;
        const columnOffset = thRef.current.getBoundingClientRect().left;
        const spaceUsedBeforeColumn = columnOffset - containerOffset;
        const newWidth = cursorOffset - spaceUsedBeforeColumn;

        return updateWidth(id, newWidth);
    }, [fullOptions.defaultMinWidth, getColumnDefinition, updateWidth]);

    const columnWidths = useMemo(
        () => columnDefinitions.map((colDef) => (widths[colDef.id] ?? 0)),
        [columnDefinitions, widths]
    );

    useLayoutEffect(() => {
        if (!containerRef.current || columnWidths.length === 0) {
            return;
        }

        const sumColumnWidths = columnWidths.reduce((acc, width) => acc + width, 0);
        const colGroupWidths = columnWidths.map((width) => `${width.toString()}px`);

        if (
            columnWidths.length === 1
            || sumColumnWidths <= containerRef.current.getBoundingClientRect().width
        ) {
            colGroupWidths[colGroupWidths.length - 1] = "auto";
        }

        // State depends on layout measurement, it cannot be computed during render.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setColGroupWidths(prev => {
            const isSame = (
                prev?.length === colGroupWidths.length
                && prev.every((w, i) => w === colGroupWidths[i])
            );

            return isSame ? prev : colGroupWidths;
        });
    }, [columnWidths, containerWidthVersion]);

    return {
        colGroupWidths,
        columnWidths,
        containerRef,
        guideRef,
        onResize,
        onResizeStart,
        onResizeStop,
        updateWidth,
        widths,
    };
}
