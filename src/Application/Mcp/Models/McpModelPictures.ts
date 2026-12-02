import { DocumentReadEncoding } from "@/Application/Agents/Models/DocumentReadEncoding";
import type { PictureTranscoder } from "@/Application/Projects/Files/Interfaces/PictureTranscoder";

import { MCP_IMAGE_MIME_TYPES } from "../Config/McpConfig";
import type { McpCallResult } from "../Interfaces/McpCallResult";
import type { McpContentBlock } from "../Interfaces/McpContentBlock";

/**
 * Every provider takes PNG and JPEG, not every one WebP or GIF, so any other format becomes a PNG before it reaches the
 * model; the kept project file stays as the server sent it. An undecodable picture is left as it came, and
 * `McpContentConverter` leaves it out with a note.
 */
export class McpModelPictures
{
  static async forModel(result: McpCallResult, transcoder: PictureTranscoder): Promise<McpCallResult>
  {
    if (!result.content.some((block) => McpModelPictures.foreign(block) !== null)) {
      return result;
    }

    return { ...result, content: await Promise.all(result.content.map((block) => McpModelPictures.converted(block, transcoder))) };
  }

  private static foreign(block: McpContentBlock): string | null
  {
    if (block.type === "image") {
      return MCP_IMAGE_MIME_TYPES.has(block.mimeType) ? null : block.dataBase64;
    }

    if (block.type !== "resource" || block.blobBase64 === null || block.mimeType === null) {
      return null;
    }

    const mimeType = block.mimeType.toLowerCase();

    return mimeType.startsWith("image/") && mimeType !== "image/svg+xml" && !MCP_IMAGE_MIME_TYPES.has(mimeType) ? block.blobBase64 : null;
  }

  private static async converted(block: McpContentBlock, transcoder: PictureTranscoder): Promise<McpContentBlock>
  {
    const data = McpModelPictures.foreign(block);

    if (data === null) {
      return block;
    }

    try {
      const png = DocumentReadEncoding.encodeBase64(await transcoder.toPng(DocumentReadEncoding.decodeBase64(data)));

      if (block.type === "image") {
        return { ...block, mimeType: "image/png", dataBase64: png };
      }

      return block.type === "resource" ? { ...block, mimeType: "image/png", blobBase64: png } : block;
    } catch {
      return block;
    }
  }
}
