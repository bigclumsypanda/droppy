// @vitest-environment jsdom
import { AssistantRuntimeProvider, type AttachmentAdapter, type ChatModelAdapter, useAui, useLocalRuntime } from "@assistant-ui/react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { useEffect } from "react";
import { beforeEach, describe, expect, it } from "vitest";

import type { ModelOption } from "@/Views/Components/Vendor/AssistantUi/model-selector.aui";
import { AssistantChatComposer } from "@/Views/Containers/Chat/AssistantChatComposer";
import { I18nInitializer } from "@/Views/Translations";

const CHAT_MODEL: ChatModelAdapter = {
  async *run()
  {
    await Promise.resolve();
    yield { content: [], status: { type: "complete", reason: "stop" } };
  },
};

function adapter(withContent: boolean): AttachmentAdapter
{
  return {
    accept: "image/*",
    add: (state) =>
      Promise.resolve({
        id: "att-1",
        type: "image",
        name: state.file.name,
        file: state.file,
        status: { type: "requires-action", reason: "composer-send" },
        ...(withContent ? { content: [{ type: "image" as const, image: "data:image/png;base64,iVBORw0KGgo=", filename: state.file.name }] } : {}),
      }),
    send: (attachment) => Promise.resolve({ ...attachment, status: { type: "complete" }, content: attachment.content ?? [] }),
    remove: () => Promise.resolve(),
  };
}

function AddAttachmentOnMount()
{
  const aui = useAui();

  useEffect(() => {
    void aui.composer.addAttachment(new File([new Uint8Array([1])], "screenshot.png", { type: "image/png" }));
  }, [aui]);

  return null;
}

function SetComposerText({ text }: { readonly text: string })
{
  const aui = useAui();

  return <button type="button" data-testid="set-composer-text" onClick={() => aui.composer.setText(text)}>Set text</button>;
}

function renderComposer(attachments: AttachmentAdapter, modelOptions: readonly ModelOption[] = [], mentions?: {
  readonly items: readonly { readonly id: string; readonly type: string; readonly label: string; readonly description?: string }[];
  readonly text: string;
}, pickChatAttachments?: () => Promise<readonly File[] | null>)
{
  function Harness()
  {
    const runtime = useLocalRuntime(CHAT_MODEL, { adapters: { attachments } });

    return (
      <AssistantRuntimeProvider runtime={runtime}>
        {pickChatAttachments === undefined ? <AddAttachmentOnMount /> : null}
        {mentions === undefined ? null : <SetComposerText text={mentions.text} />}
        <AssistantChatComposer
          loadChatSelection={() => Promise.resolve(null)}
          saveChatSelection={() => undefined}
          saveChatReasoningEffort={() => undefined}
          models={[]}
          modelOptions={modelOptions}
          imagesEnabled
          imageBlockedNo={false}
          readClipboardImage={() => Promise.resolve(null)}
          {...(pickChatAttachments === undefined ? {} : { pickChatAttachments })}
          {...(mentions === undefined ? {} : { mentionItems: mentions.items })}
        />
      </AssistantRuntimeProvider>
    );
  }

  return render(<Harness />);
}

describe("AssistantChatComposer attachment preview", () => {
  beforeEach(() => {
    I18nInitializer.setup("en");
  });

  it("renders the bounded thumbnail from the attachment content", async () => {
    const { container } = renderComposer(adapter(true));

    await waitFor(() => expect(container.querySelector('[data-testid^="attachment-preview-"]')).not.toBeNull());
    expect(container.querySelector('[data-testid^="attachment-preview-"]')?.getAttribute("src")).toBe("data:image/png;base64,iVBORw0KGgo=");
  });

  it("drops the attachment once its chip is deleted from the message", async () => {
    const { container } = renderComposer(adapter(true), [], { items: [], text: "no picture after all" });

    await waitFor(() => expect(container.querySelector('[data-testid^="attachment-preview-"]')).not.toBeNull());
    await screen.findByText("Image #1");
    fireEvent.click(screen.getByTestId("set-composer-text"));

    await waitFor(() => expect(container.querySelector('[data-testid^="attachment-preview-"]')).toBeNull());
  });

  it("falls back to the extension label when the attachment has no image content", async () => {
    const { container } = renderComposer(adapter(false));

    await waitFor(() => expect(container.textContent).toContain("screenshot.png"));
    expect(container.querySelector('[data-testid^="attachment-preview-"]')).toBeNull();
  });

  it("uses the native picker from the existing attachment button", async () => {
    let picks = 0;

    renderComposer(adapter(true), [], undefined, () => {
      picks += 1;

      return Promise.resolve([new File([new Uint8Array([1])], "picked.png", { type: "image/png" })]);
    });

    fireEvent.click(screen.getByRole("button", { name: "Attach image, SVG or document (PDF, TXT, MD, CSV, JSON)" }));

    await waitFor(() => expect(screen.getByText("picked.png")).toBeInTheDocument());
    expect(picks).toBe(1);
    expect(document.querySelector('input[type="file"]')).toBeNull();
  });
});

describe("AssistantChatComposer reasoning select", () => {
  beforeEach(() => {
    I18nInitializer.setup("en");
  });

  const MODEL_ONE: ModelOption = {
    id: "p1:model-1",
    name: "Model One",
    efforts: [
      { id: "none", name: "Off" },
      { id: "low", name: "Low" },
      { id: "high", name: "High" },
    ],
  };

  it("renders the model's reasoning level in a separate select, not inside the model trigger", () => {
    const { getByTestId } = renderComposer(adapter(false), [MODEL_ONE]);

    const trigger = getByTestId("chat-reasoning-select");

    expect(trigger).toHaveAttribute("aria-label", "Reasoning effort");
    expect(trigger).toHaveTextContent("Off");
    // The model trigger shows only the model name; the level lives in its own select.
    expect(getByTestId("chat-model-picker")).toHaveTextContent("Model One");
    expect(getByTestId("chat-model-picker")).not.toHaveTextContent("High");
  });

  it("hides the reasoning select for a model without configurable reasoning", () => {
    const plain: ModelOption = { id: "p1:plain", name: "Plain" };
    const { queryByTestId } = renderComposer(adapter(false), [plain]);

    expect(queryByTestId("chat-reasoning-select")).toBeNull();
  });

  it("defaults to medium when the model supports it", () => {
    const model: ModelOption = {
      id: "p1:model-1",
      name: "Model One",
      efforts: [
        { id: "none", name: "Off" },
        { id: "low", name: "Low" },
        { id: "medium", name: "Medium" },
        { id: "high", name: "High" },
      ],
    };

    const { getByTestId } = renderComposer(adapter(false), [model]);

    expect(getByTestId("chat-reasoning-select")).toHaveTextContent("Medium");
  });
});

describe("AssistantChatComposer mentions", () => {
  beforeEach(() => {
    I18nInitializer.setup("en");
  });

  const ITEMS = [
    { id: "file-hero", type: "file", label: "Hero", description: "image" },
    { id: "file-door", type: "file", label: "Hero / Body / Door", description: "vector" },
    { id: "file-1", type: "file", label: "Bike style", description: "document" },
  ];

  it("renders canonical directives as atomic mention chips in the composer", async () => {
    renderComposer(adapter(false), [], { items: ITEMS, text: ":file[Hero / Body / Door]{name=file-door}" });
    fireEvent.click(screen.getByTestId("set-composer-text"));

    const chip = await screen.findByTestId("chat-mention-chip");

    expect(chip).toHaveTextContent("Hero / Body / Door");
    expect(chip).toHaveAttribute("data-mention-type", "file");
    expect(screen.getByTestId("chat-composer")).not.toHaveTextContent("file-door");
  });

  it("shows only the first three matches", async () => {
    const items = Array.from({ length: 30 }, (_, index) => ({
      id: `file-${index}`,
      type: "file",
      label: `Hero / Layer ${index}`,
      description: "image",
    }));

    renderComposer(adapter(false), [], { items, text: "@" });
    fireEvent.click(screen.getByTestId("set-composer-text"));

    const picker = await screen.findByRole("listbox", { name: "Mention a project file" });

    await waitFor(() => expect(within(picker).getAllByRole("option")).toHaveLength(3));
    expect(picker).toHaveTextContent("Layer 0");
    expect(picker).toHaveTextContent("Layer 2");
    expect(picker).not.toHaveTextContent("Layer 3");
  });
});

describe("AssistantChatComposer once the conversation has started", () => {
  beforeEach(() => {
    I18nInitializer.setup("en");
  });

  const MODEL: ModelOption = { id: "p1:model-1", name: "Model One", efforts: [{ id: "low", name: "Low" }, { id: "medium", name: "Medium" }] };

  function renderStarted(options: { readonly started: boolean; readonly voiceActive?: boolean })
  {
    function Harness()
    {
      const runtime = useLocalRuntime(CHAT_MODEL, {
        adapters: { attachments: adapter(false) },
        ...(options.started ? { initialMessages: [{ role: "user" as const, content: [{ type: "text" as const, text: "Hello" }] }] } : {}),
      });

      return (
        <AssistantRuntimeProvider runtime={runtime}>
          <AssistantChatComposer
            loadChatSelection={() => Promise.resolve(null)}
            saveChatSelection={() => undefined}
            saveChatReasoningEffort={() => undefined}
            models={[]}
            modelOptions={[MODEL]}
            imagesEnabled
            imageBlockedNo={false}
            readClipboardImage={() => Promise.resolve(null)}
            voiceActive={options.voiceActive === true}
            voiceSurface={<div data-testid="voice-surface-slot" />}
          />
        </AssistantRuntimeProvider>
      );
    }

    return render(<Harness />);
  }

  it("locks the model and its level after it, names both and says how to pick others", async () => {
    const { getByTestId } = renderStarted({ started: true });
    const locked = getByTestId("chat-model-locked");

    expect(locked).toHaveTextContent("Model One");
    expect(locked).toHaveTextContent("Medium");
    expect(locked).toHaveAttribute("aria-label", "Model of this conversation: Model One. It is set once the conversation starts.");

    fireEvent.click(locked);

    expect(await screen.findByText("Set for this conversation")).toBeInTheDocument();
    expect(screen.getByText(/runs on Model One with Medium reasoning/u)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New chat" })).toBeInTheDocument();
  });

  it("gives way to the voice surface while voice input is on, keeping the typing controls mounted and inert", () => {
    const { getByTestId, rerender } = renderStarted({ started: false, voiceActive: true });
    const form = getByTestId("chat-composer-form");

    expect(form).toHaveAttribute("data-voice", "true");
    expect(getByTestId("voice-surface-slot")).toBeInTheDocument();
    expect(form.querySelector(".droppy-composer-typing")).toHaveAttribute("inert");
    expect(getByTestId("chat-composer")).toBeInTheDocument();

    rerender(<span />);
  });
});
