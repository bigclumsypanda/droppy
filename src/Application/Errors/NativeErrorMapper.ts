import { RENDER_ERROR_CODES } from "@/Application/Ports/Config/RenderErrorCodes";
import type { RenderWarning } from "@/Application/Ports/Interfaces/RenderWarning";
import { RenderError } from "@/Application/Ports/Models/RenderError";
import type { RenderErrorCode } from "@/Application/Ports/Types/RenderErrorCode";

import { SECURITY_ERROR_CODES } from "./Config/SecurityErrorCodes";
import type { RenderErrorPayload } from "./Interfaces/RenderErrorPayload";
import type { SecurityErrorPayload } from "./Interfaces/SecurityErrorPayload";
import type { ServiceErrorPayload } from "./Interfaces/ServiceErrorPayload";
import { SecurityError } from "./SecurityError";
import type { SecurityErrorCode } from "./Types/SecurityErrorCode";

export class NativeErrorMapper
{
  /**
   * Maps an IPC rejection (the value `invoke` rejects with) into a typed error.
   *
   * - `{ kind: "security", code, message, ... }` — a structured security error
   *   from a Rust command → `SecurityError`.
   * - `{ kind: "service", message, ... }` — a non-security native failure.
   * - `{ kind: "render", code, message, ... }` — a bounded native renderer
   *   rejection with its structured warning context.
   * - a string — a denial by the Tauri ACL/capability layer (or an error that
   *   was not structured) → `permission.denied`.
   * - anything else — unexpected rejection → `native.unavailable`.
   */
  static fromPayload(value: unknown): Error
  {
    if (NativeErrorMapper.isRenderErrorPayload(value)) {
      return new RenderError(value.code, value.message, NativeErrorMapper.renderWarnings(value["warnings"]));
    }

    if (NativeErrorMapper.isSecurityErrorPayload(value)) {
      return new SecurityError(value.code, value.message, {
        operation: value.operation,
        detail: value.detail,
      });
    }

    if (NativeErrorMapper.isServiceErrorPayload(value)) {
      return new Error(value.message);
    }

    if (typeof value === "string") {
      return SecurityError.permissionDenied(value);
    }

    return SecurityError.nativeUnavailable(NativeErrorMapper.describeMalformedPayload(value));
  }

  private static isRecord(value: unknown): value is Record<string, unknown>
  {
    return typeof value === "object" && value !== null;
  }

  private static isOptionalString(value: unknown): value is string | undefined
  {
    return value === undefined || typeof value === "string";
  }

  private static isSecurityErrorCode(value: unknown): value is SecurityErrorCode
  {
    return typeof value === "string" && (SECURITY_ERROR_CODES as readonly string[]).includes(value);
  }

  private static isSecurityErrorPayload(value: unknown): value is SecurityErrorPayload
  {
    if (!NativeErrorMapper.isRecord(value)) {
      return false;
    }

    return (
      value["kind"] === "security"
      && NativeErrorMapper.isSecurityErrorCode(value["code"])
      && typeof value["message"] === "string"
      && NativeErrorMapper.isOptionalString(value["operation"])
      && NativeErrorMapper.isOptionalString(value["detail"])
    );
  }

  private static isServiceErrorPayload(value: unknown): value is ServiceErrorPayload
  {
    if (!NativeErrorMapper.isRecord(value)) {
      return false;
    }

    return (
      value["kind"] === "service"
      && typeof value["message"] === "string"
      && NativeErrorMapper.isOptionalString(value["operation"])
      && NativeErrorMapper.isOptionalString(value["detail"])
    );
  }

  private static describeMalformedPayload(value: unknown): string
  {
    try {
      return String(value);
    } catch {
      return "malformed native error payload";
    }
  }

  private static isRenderErrorCode(value: unknown): value is RenderErrorCode
  {
    return typeof value === "string" && (RENDER_ERROR_CODES as readonly string[]).includes(value);
  }

  private static isRenderErrorPayload(value: unknown): value is RenderErrorPayload
  {
    if (!NativeErrorMapper.isRecord(value)) {
      return false;
    }

    return (
      value["kind"] === "render"
      && NativeErrorMapper.isRenderErrorCode(value["code"])
      && typeof value["message"] === "string"
    );
  }

  private static renderWarnings(value: unknown): readonly RenderWarning[]
  {
    if (!Array.isArray(value)) {
      return [];
    }

    return value.filter((warning): warning is RenderWarning =>
      NativeErrorMapper.isRecord(warning)
      && typeof warning["code"] === "string"
      && typeof warning["message"] === "string"
    );
  }
}
