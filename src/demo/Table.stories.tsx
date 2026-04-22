import type { Meta, StoryObj } from "@storybook/react-vite";

import Table from "./Table";
import { expect, spyOn, waitFor } from "storybook/test";
import { type ReactNode, useEffect } from "react";

const meta = {
    component: Table,
    args: {
        columnDefinitions: [
            {
                id: "col1",
                title: "Column 1",
                defaultWidth: 100,
                minWidth: 100,
            },
            {
                id: "col2",
                title: "C2",
                defaultWidth: 200,
                minWidth: 200,
            },
            {
                id: "col3",
                title: "Column 3 with a long column title",
                defaultWidth: 300,
                minWidth: 100,
            },
        ],
        data: [
            [
                "row 1 col 1",
                "row 1 col 2",
                "row 1 col 3",
            ],
            [
                "row 2 col 1 contains a longer string",
                "row 2 col 2",
                "row 2 col 3 contains an even loooooooooooooonger string",
            ]
        ],
        noWrap: false,
    },
} satisfies Meta<typeof Table>

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Since the CLI test runner is sometimes issuing the "resize" event that interferes with
 * resizing, and the component is already rendered when processing `play`, this wrapper blocks
 * the "resize" event from being attached.
 */
function WindowSpyWrapper({ children }: { children: ReactNode }) {
    const originalAddEventListener = window.addEventListener;
    const spy = spyOn(window, 'addEventListener').mockImplementation((type, listener, options) => {
        if (type !== 'resize') {
            return originalAddEventListener.call(window, type, listener, options);
        }
    });

    useEffect(() => {
        return () => spy.mockRestore();
    }, [spy]);

    return <>{children}</>;
}

export const Resize: Story = {
    render: (args) => {
        return (
            <WindowSpyWrapper>
                <Table {...args} />
            </WindowSpyWrapper>
        )
    },
    play: async ({ canvas, userEvent }) => {
        const column = canvas.getByText("Column 1");
        const initialColumnWidth = column.closest("th")?.getBoundingClientRect().width;

        if (!initialColumnWidth) {
            throw new Error("Unable to detect column width");
        }

        const handle = canvas.getByLabelText("Resize column: Column 1");
        const step = 50;

        const start = handle.getBoundingClientRect();
        const x = start.left + start.width / 2;
        const y = start.top + start.height / 2;

        await userEvent.pointer([
            { target: handle, coords: { x, y }, keys: "[MouseLeft>]" },
            { coords: { x: x + step, y } },
            { keys: "[/MouseLeft]" },
        ]);

        await waitFor(() => {
            expect(column.closest("th")?.getBoundingClientRect().width).toBeGreaterThan(
                initialColumnWidth + step - 1
            );
        });
    },
}

export const ResizeToOverflow: Story = {
    render: (args) => (
        <WindowSpyWrapper>
            <Table {...args} />
        </WindowSpyWrapper>
    ),
    args: {
        columnDefinitions: [
            { id: "col1", title: "Column 1", defaultWidth: 100, minWidth: 50 },
            { id: "col2", title: "C2", defaultWidth: 100, minWidth: 50 },
            { id: "col3", title: "Column 3", minWidth: 50 },
        ],
    },
    play: async ({ canvas, canvasElement, userEvent }) => {
        await waitFor(() => {
            const lastCol = canvasElement.querySelector('colgroup col:last-child') as HTMLElement;
            expect(lastCol).not.toBeNull();
            expect(lastCol.style.width).toBe('auto');
        });

        const col3Th = canvas.getByText("Column 3").closest("th");
        if (!col3Th) throw new Error("Unable to detect col3 width");
        const col3Width = col3Th.getBoundingClientRect().width;

        const handle = canvas.getByLabelText("Resize column: C2");
        const { left, width, top, height } = handle.getBoundingClientRect();
        const x = left + width / 2;
        const y = top + height / 2;

        await userEvent.pointer([
            { target: handle, coords: { x, y }, keys: "[MouseLeft>]" },
            { coords: { x: x + col3Width - 50 + 1, y } },
            { keys: "[/MouseLeft]" },
        ]);

        await waitFor(() => {
            const lastCol = canvasElement.querySelector('colgroup col:last-child') as HTMLElement;
            expect(lastCol.style.width).not.toBe('auto');
        });
    },
}

export const ResizeToNonOverflow: Story = {
    render: (args) => (
        <WindowSpyWrapper>
            <Table {...args} />
        </WindowSpyWrapper>
    ),
    args: {
        columnDefinitions: [
            { id: "col1", title: "Column 1", defaultWidth: 600, minWidth: 50 },
            { id: "col2", title: "C2", defaultWidth: 600, minWidth: 50 },
            { id: "col3", title: "Column 3", defaultWidth: 600, minWidth: 50 },
        ],
    },
    play: async ({ canvas, canvasElement, userEvent }) => {
        await waitFor(() => {
            const lastCol = canvasElement.querySelector('colgroup col:last-child') as HTMLElement;
            expect(lastCol).not.toBeNull();
            expect(lastCol.style.width).not.toBe('auto');
        });

        const col1Th = canvas.getByText("Column 1").closest("th");
        if (!col1Th) throw new Error("Unable to detect col1 width");
        const col1Width = col1Th.getBoundingClientRect().width;

        const handle = canvas.getByLabelText("Resize column: Column 1");
        const { left, width, top, height } = handle.getBoundingClientRect();
        const x = left + width / 2;
        const y = top + height / 2;

        await userEvent.pointer([
            { target: handle, coords: { x, y }, keys: "[MouseLeft>]" },
            { coords: { x: x - (col1Width - 50), y } },
            { keys: "[/MouseLeft]" },
        ]);

        await waitFor(() => {
            const lastCol = canvasElement.querySelector('colgroup col:last-child') as HTMLElement;
            expect(lastCol.style.width).toBe('auto');
        });
    },
}

export const ResizeWithKeys: Story = {
    play: async ({ canvas, userEvent }) => {
        const column = canvas.getByText("Column 1");
        const initialColumnWidth = column.closest("th")?.getBoundingClientRect().width;

        if (!initialColumnWidth) {
            throw new Error("Unable to detect column width");
        }

        const handle = canvas.getByLabelText("Resize column: Column 1");

        await userEvent.tab();
        expect(handle).toHaveFocus();
        await userEvent.keyboard("{ArrowRight}{ArrowRight}{ArrowRight}");

        await waitFor(() => {
            expect(column.closest("th")?.getBoundingClientRect().width).toBeGreaterThan(
                initialColumnWidth + 29
            );
        });

        expect(handle).toHaveFocus();
        await userEvent.keyboard("{ArrowLeft}{ArrowLeft}{ArrowLeft}");

        await waitFor(() => {
            expect(column.closest("th")?.getBoundingClientRect().width).toBeLessThan(
                initialColumnWidth + 1
            );
        });
    },
}
