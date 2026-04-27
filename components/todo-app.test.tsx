import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { axe } from "jest-axe";
import { afterEach, describe, expect, it, vi } from "vitest";

import { TodoApp } from "./todo-app";

/** Minimal DataTransfer mock for HTML5 DnD simulation in jsdom. */
function createMockDataTransfer() {
  const data: Record<string, string> = {};
  return {
    effectAllowed: "none",
    dropEffect: "none",
    getData: (format: string) => data[format] ?? "",
    setData: (format: string, value: string) => { data[format] = value; },
    clearData: () => { Object.keys(data).forEach((k) => delete data[k]); },
    types: [] as readonly string[],
    files: [] as readonly File[],
    items: [] as readonly DataTransferItem[],
    setDragImage: () => {},
  } as unknown as DataTransfer;
}

describe("<TodoApp />", () => {
  it("renders empty state initially", async () => {
    render(<TodoApp />);
    expect(
      await screen.findByText("暂无待办，添加一项试试"),
    ).toBeInTheDocument();
    expect(screen.getByText("今天想做点什么？")).toBeInTheDocument();
  });

  it("adds a todo via Enter key and clears the input", async () => {
    const user = userEvent.setup();
    render(<TodoApp />);
    const input = screen.getByLabelText("新待办内容");
    await user.type(input, "买菜{enter}");
    expect(await screen.findByText("买菜")).toBeInTheDocument();
    expect(input).toHaveValue("");
    expect(screen.getByText(/还有 1 件事待处理/)).toBeInTheDocument();
  });

  it("toggles a todo via its checkbox", async () => {
    const user = userEvent.setup();
    render(<TodoApp />);
    const input = screen.getByLabelText("新待办内容");
    await user.type(input, "做饭{enter}");

    const checkbox = await screen.findByRole("checkbox", {
      name: /标记 "做饭" 为已完成/,
    });
    await user.click(checkbox);

    await waitFor(() => {
      expect(checkbox).toHaveAttribute("aria-checked", "true");
    });
    expect(screen.getByText("全部完成 ✨ 给自己一个奖励吧")).toBeInTheDocument();
  });

  it("removes a todo via its delete button", async () => {
    const user = userEvent.setup();
    render(<TodoApp />);
    const input = screen.getByLabelText("新待办内容");
    await user.type(input, "扔垃圾{enter}");

    const deleteBtn = await screen.findByRole("button", {
      name: /删除 "扔垃圾"/,
    });
    await user.click(deleteBtn);

    await waitFor(() => {
      expect(screen.queryByText("扔垃圾")).not.toBeInTheDocument();
    });
  });

  it("filters between all / active / completed", async () => {
    const user = userEvent.setup();
    render(<TodoApp />);
    const input = screen.getByLabelText("新待办内容");
    await user.type(input, "task-A{enter}");
    await user.type(input, "task-B{enter}");

    const taskACheckbox = await screen.findByRole("checkbox", {
      name: /标记 "task-A" 为已完成/,
    });
    await user.click(taskACheckbox);

    await user.click(screen.getByRole("button", { name: "进行中", pressed: false }));
    expect(screen.queryByText("task-A")).not.toBeInTheDocument();
    expect(screen.getByText("task-B")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "已完成" }));
    expect(screen.getByText("task-A")).toBeInTheDocument();
    expect(screen.queryByText("task-B")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "全部" }));
    expect(screen.getByText("task-A")).toBeInTheDocument();
    expect(screen.getByText("task-B")).toBeInTheDocument();
  });

  it("clear-completed button only appears when something is completed", async () => {
    const user = userEvent.setup();
    render(<TodoApp />);
    expect(
      screen.queryByRole("button", { name: "清除已完成" }),
    ).not.toBeInTheDocument();

    const input = screen.getByLabelText("新待办内容");
    await user.type(input, "alpha{enter}");
    const checkbox = await screen.findByRole("checkbox", {
      name: /标记 "alpha" 为已完成/,
    });
    await user.click(checkbox);

    const clearBtn = await screen.findByRole("button", {
      name: "清除已完成",
    });
    await user.click(clearBtn);

    await waitFor(() => {
      expect(screen.queryByText("alpha")).not.toBeInTheDocument();
    });
  });

  it("disables submit when input is empty/whitespace", async () => {
    const user = userEvent.setup();
    render(<TodoApp />);
    const submit = screen.getByRole("button", { name: /添加/ });
    expect(submit).toBeDisabled();

    await user.type(screen.getByLabelText("新待办内容"), "   ");
    expect(submit).toBeDisabled();
  });

  it("Escape clears the input draft", async () => {
    const user = userEvent.setup();
    render(<TodoApp />);
    const input = screen.getByLabelText("新待办内容");
    await user.type(input, "draft");
    expect(input).toHaveValue("draft");
    await user.keyboard("{Escape}");
    expect(input).toHaveValue("");
  });

  it("renders a delete button for each todo (a11y: keyboard reachable)", async () => {
    const user = userEvent.setup();
    render(<TodoApp />);
    const input = screen.getByLabelText("新待办内容");
    await user.type(input, "first{enter}");
    await user.type(input, "second{enter}");

    const list = await screen.findByRole("list");
    const buttons = within(list).getAllByRole("button", { name: /^删除 "/ });
    expect(buttons).toHaveLength(2);
    buttons.forEach((b) => expect(b).not.toBeDisabled());
  });

  // R6: axe accessibility audit
  describe("accessibility (axe)", () => {
    it("R6: no axe violations on empty state", async () => {
      const { container } = render(<TodoApp />);
      await screen.findByText("今天想做点什么？");
      const results = await axe(container);
      expect(results).toHaveNoViolations();
    });

    it("R6: no axe violations with todos present", async () => {
      const user = userEvent.setup();
      const { container } = render(<TodoApp />);
      await user.type(screen.getByLabelText("新待办内容"), "buy milk{enter}");
      await user.type(screen.getByLabelText("新待办内容"), "walk dog{enter}");
      await screen.findByText("buy milk");
      const results = await axe(container);
      expect(results).toHaveNoViolations();
    });
  });

  // R6: keyboard Tab order — delete button must be reachable without a mouse
  describe("keyboard navigation", () => {
    it("R6: delete button is keyboard-accessible via Tab after checkbox", async () => {
      const user = userEvent.setup();
      render(<TodoApp />);
      await user.type(screen.getByLabelText("新待办内容"), "task{enter}");

      const checkbox = await screen.findByRole("checkbox", {
        name: /标记 "task"/,
      });
      checkbox.focus();

      await user.tab();

      expect(document.activeElement).toBe(
        screen.getByRole("button", { name: /删除 "task"/ }),
      );
    });
  });

  // R9: priority selector
  describe("priority selector (R9)", () => {
    it("renders priority buttons and defaults to medium", () => {
      render(<TodoApp />);
      expect(
        screen.getByRole("button", { name: "高", pressed: false }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "中", pressed: true }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "低", pressed: false }),
      ).toBeInTheDocument();
    });

    it("adds a todo with selected priority and shows badge", async () => {
      const user = userEvent.setup();
      render(<TodoApp />);
      await user.click(screen.getByRole("button", { name: "高" }));
      await user.type(screen.getByLabelText("新待办内容"), "urgent task{enter}");

      const listItem = await screen.findByText("urgent task").then(
        (el) => el.closest("li")!,
      );
      expect(within(listItem).getByText("高")).toBeInTheDocument();
    });
  });

  // R9: due date
  describe("due date (R9)", () => {
    it("renders date input", () => {
      render(<TodoApp />);
      expect(screen.getByLabelText("截止日期")).toBeInTheDocument();
    });

    it("adds a todo with due date and shows date label", async () => {
      const user = userEvent.setup();
      render(<TodoApp />);
      const futureDate = "2030-12-31";
      await user.type(screen.getByLabelText("新待办内容"), "future task");
      await user.type(screen.getByLabelText("截止日期"), futureDate);
      await user.click(screen.getByRole("button", { name: /添加/ }));

      await screen.findByText("future task");
      expect(screen.getByText(/2030\/12\/31/)).toBeInTheDocument();
    });

    it("overdue todo shows expired indicator", async () => {
      const user = userEvent.setup();
      render(<TodoApp />);
      const pastDate = "2020-01-01";
      await user.type(screen.getByLabelText("新待办内容"), "forgotten task");
      await user.type(screen.getByLabelText("截止日期"), pastDate);
      await user.click(screen.getByRole("button", { name: /添加/ }));

      await screen.findByText("forgotten task");
      expect(screen.getByText(/已过期/)).toBeInTheDocument();
    });
  });

  // R9: R6-compatible — axe on new UI
  describe("accessibility with priority + due date (R9+R6)", () => {
    it("no axe violations with priority and due date UI", async () => {
      const user = userEvent.setup();
      const { container } = render(<TodoApp />);
      await user.click(screen.getByRole("button", { name: "高" }));
      await user.type(screen.getByLabelText("新待办内容"), "inspect{enter}");
      await screen.findByText("inspect");
      const results = await axe(container);
      expect(results).toHaveNoViolations();
    });
  });

  // R8: M3 write-error alert
  describe("write error handling (R8)", () => {
    afterEach(() => {
      vi.restoreAllMocks();
    });

    it("shows an alert when localStorage.setItem throws, dismiss clears it", async () => {
      vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
        throw new Error("QuotaExceededError");
      });

      const user = userEvent.setup();
      render(<TodoApp />);
      await user.type(screen.getByLabelText("新待办内容"), "test{enter}");

      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent("无法保存到本地存储");

      await user.click(screen.getByRole("button", { name: "关闭错误提示" }));
      await waitFor(() =>
        expect(screen.queryByRole("alert")).not.toBeInTheDocument(),
      );
    });
  });

  // R10: drag-and-drop reorder
  describe("drag-and-drop reorder (R10)", () => {
    it("renders a drag handle for each todo item", async () => {
      const user = userEvent.setup();
      render(<TodoApp />);
      await user.type(screen.getByLabelText("新待办内容"), "a{enter}");
      await user.type(screen.getByLabelText("新待办内容"), "b{enter}");

      const handles = screen.getAllByLabelText(/拖拽排序/);
      expect(handles).toHaveLength(2);
    });

    it("drag handle is not in tab order (keyboard nav preserved)", async () => {
      const user = userEvent.setup();
      render(<TodoApp />);
      await user.type(screen.getByLabelText("新待办内容"), "task{enter}");

      const handle = await screen.findByLabelText(/拖拽排序/);
      expect(handle).toHaveAttribute("tabindex", "-1");
    });

    it("reorders items via HTML5 drag-and-drop events", async () => {
      const user = userEvent.setup();
      render(<TodoApp />);
      await user.type(screen.getByLabelText("新待办内容"), "first{enter}");
      await user.type(screen.getByLabelText("新待办内容"), "second{enter}");
      await user.type(screen.getByLabelText("新待办内容"), "third{enter}");

      // Initial: ["third", "second", "first"] (prepended)
      const items = screen.getAllByRole("listitem");
      expect(items[0]).toHaveTextContent("third");
      expect(items[1]).toHaveTextContent("second");
      expect(items[2]).toHaveTextContent("first");

      // Simulate drag "second" over "third"
      const dt = createMockDataTransfer();
      fireEvent.dragStart(items[1], { dataTransfer: dt });
      fireEvent.dragOver(items[0], { dataTransfer: dt });
      fireEvent.drop(items[0], { dataTransfer: dt });
      fireEvent.dragEnd(items[1], { dataTransfer: dt });

      // After: ["second", "third", "first"]
      const reordered = screen.getAllByRole("listitem");
      expect(reordered[0]).toHaveTextContent("second");
      expect(reordered[1]).toHaveTextContent("third");
      expect(reordered[2]).toHaveTextContent("first");
    });

    it("no axe violations with drag handles", async () => {
      const user = userEvent.setup();
      const { container } = render(<TodoApp />);
      await user.type(screen.getByLabelText("新待办内容"), "drag{enter}");
      await screen.findByText("drag");
      const results = await axe(container);
      expect(results).toHaveNoViolations();
    });
  });
});
