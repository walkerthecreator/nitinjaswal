// Sending a message left on the desktop. For now this is a stand-in that only waits a moment,
// so the interface can be built and tried: nothing leaves the browser yet. To deliver for
// real, replace the body with a POST to a server route that emails or stores the message.

export type MessageDraft = { name: string; message: string };

export const MESSAGE_LIMITS = { name: 80, message: 2000 };

export async function sendMessage(draft: MessageDraft): Promise<void> {
  void draft;
  await new Promise((resolve) => setTimeout(resolve, 900));
}
