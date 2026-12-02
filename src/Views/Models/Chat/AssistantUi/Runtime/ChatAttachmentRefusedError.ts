/** Fails the send, so assistant-ui keeps the message in the composer; the user has already been told why. */
export class ChatAttachmentRefusedError extends Error
{
  constructor(name: string)
  {
    super(`${name} was not added to the project's files`);
    this.name = "ChatAttachmentRefusedError";
  }
}
