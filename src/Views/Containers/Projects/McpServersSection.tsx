import { Braces, LogIn, Pencil, Plug, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";

import type { RemoteMcpSnapshot } from "@/Application/Mcp/Interfaces/RemoteMcpSnapshot";
import type { WorkspacePort } from "@/Application/Ports/Interfaces/WorkspacePort";
import { WORKSPACE_CONFIG } from "@/Application/Workspace/Config/WorkspaceConfig";
import type { McpServerDraft } from "@/Application/Workspace/Interfaces/McpServerDraft";
import type { WorkspaceMcpServer } from "@/Application/Workspace/Interfaces/WorkspaceMcpServer";
import { McpJsonEditing } from "@/Application/Workspace/Models/McpJsonEditing";
import { WorkspacePaths } from "@/Application/Workspace/Models/WorkspacePaths";
import { PageSection } from "@/Views/Components/App/PageSection";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/Views/Components/Ui/alert-dialog";
import { Badge } from "@/Views/Components/Ui/badge";
import { Button } from "@/Views/Components/Ui/button";
import { Switch } from "@/Views/Components/Ui/switch";

import { McpServerDialog, type McpServerEditing } from "./McpServerDialog";
import { TextFileDialog } from "./TextFileDialog";
import type { ResourceRoot } from "./Types/ResourceRoot";

function serverSummary(server: WorkspaceMcpServer): string | null
{
  const stdio = server.config?.stdio;

  return stdio === undefined ? server.config?.url ?? null : [stdio.command, ...stdio.args].join(" ");
}

/**
 * The project's servers win over the home folder's by name. Whether edited as a form or as JSON, the file stays the one
 * other tools read.
 */
export function McpServersSection({ servers, roots, port, mcp, onSignIn, onChanged, onError }: {
  readonly servers: readonly WorkspaceMcpServer[];
  readonly roots: readonly ResourceRoot[];
  readonly port: WorkspacePort;
  readonly mcp: RemoteMcpSnapshot;
  readonly onSignIn: (serverId: string) => Promise<unknown>;
  readonly onChanged: () => void;
  readonly onError: (error: unknown) => void;
})
{
  const { t } = useTranslation("project");
  const [editing, setEditing] = useState<McpServerEditing | null>(null);
  const [initial, setInitial] = useState<McpServerDraft | null>(null);
  const [json, setJson] = useState<ResourceRoot | null>(null);
  const [removing, setRemoving] = useState<WorkspaceMcpServer | null>(null);
  const [signingIn, setSigningIn] = useState<string | null>(null);

  // A server that signs in with OAuth connects on its own once it has; before, the user asks here.
  const signIn = (serverId: string): void => {
    setSigningIn(serverId);
    void onSignIn(serverId).catch(onError).finally(() => setSigningIn(null));
  };

  const fileOf = (scope: ResourceRoot["scope"]): string | null => {
    const root = roots.find((candidate) => candidate.scope === scope);

    return root === undefined ? null : WorkspacePaths.resolve(root.root, root.root, WORKSPACE_CONFIG.mcpFile);
  };

  const rewrite = async (scope: ResourceRoot["scope"], change: (text: string) => string): Promise<void> => {
    const file = fileOf(scope);

    if (file === null) {
      return;
    }

    const text = (await port.pathInfo(file)).exists ? (await port.readWorkspaceText(file)).content : McpJsonEditing.EMPTY;
    await port.writeWorkspaceBytes(file, new TextEncoder().encode(change(text)));
    onChanged();
  };

  const open = async (target: McpServerEditing): Promise<void> => {
    const file = fileOf(target.scope);
    const text = file !== null && (await port.pathInfo(file)).exists ? (await port.readWorkspaceText(file)).content : "";
    setInitial(McpJsonEditing.draft(text, target.name));
    setEditing(target);
  };

  const live = (server: WorkspaceMcpServer): string | null => mcp.servers.find((candidate) => candidate.serverId === server.config?.id)?.status ?? null;

  return (
    <PageSection
      title={t("workspace.serversTitle")}
      description={t("workspace.serversHint")}
      icon={Plug}
      actions={
        <>
          {roots.map((root) => (
            <Button key={root.scope} type="button" variant="ghost" size="sm" onClick={() => setJson(root)}>
              <Braces aria-hidden="true" />
              {t(root.scope === "project" ? "servers.jsonProject" : "servers.jsonGlobal")}
            </Button>
          ))}
          <Button type="button" variant="outline" size="sm" disabled={roots.length === 0} onClick={() => void open({ name: null, scope: roots[0]?.scope ?? "global" }).catch(onError)}>
            <Plus aria-hidden="true" />
            {t("servers.add")}
          </Button>
        </>
      }
      testId="workspace-servers"
    >
      {servers.length === 0 ? <p className="text-sm text-muted-foreground">{t("workspace.noServers")}</p> : (
        <ul className="flex flex-col divide-y rounded-md border">
          {servers.map((server) => {
            const status = live(server);
            const off = server.problem === "switched off in the file";

            return (
              <li key={`${server.scope}:${server.name}`} className="flex min-w-0 items-center gap-3 px-3 py-2">
                <Switch
                  checked={!off}
                  aria-label={t("servers.toggle", { name: server.name })}
                  onCheckedChange={(on) => void rewrite(server.scope, (text) => McpJsonEditing.save(text, { ...McpJsonEditing.draft(text, server.name), disabled: !on }, server.name)).catch(onError)}
                />
                <button
                  type="button"
                  className="flex min-w-0 flex-1 flex-col text-left outline-none focus-visible:underline"
                  onClick={() => void open({ name: server.name, scope: server.scope }).catch(onError)}
                >
                  <span className="text-sm font-medium">{server.name}</span>
                  <span className={off || server.problem === null ? "truncate font-mono text-xs text-muted-foreground" : "truncate text-xs text-destructive"}>
                    {off || server.problem === null ? serverSummary(server) ?? t("servers.off") : server.problem}
                  </span>
                </button>
                {status !== null && status !== "connected" && server.config?.authMode === "oauth" && (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={signingIn === server.config.id}
                    onClick={() => signIn(server.config?.id ?? "")}
                  >
                    <LogIn aria-hidden="true" />
                    {t("servers.signIn")}
                  </Button>
                )}
                {status !== null && <Badge variant={status === "connected" ? "secondary" : "outline"}>{status}</Badge>}
                <Badge variant="outline">{t(server.scope === "project" ? "workspace.levelProject" : "workspace.levelGlobal")}</Badge>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-8"
                  aria-label={t("servers.edit", { name: server.name })}
                  onClick={() => void open({ name: server.name, scope: server.scope }).catch(onError)}
                >
                  <Pencil aria-hidden="true" />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-8"
                  aria-label={t("servers.delete", { name: server.name })}
                  onClick={() => setRemoving(server)}
                >
                  <Trash2 aria-hidden="true" />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      <McpServerDialog
        editing={editing}
        roots={roots}
        initial={initial}
        taken={(scope) => servers.filter((server) => server.scope === scope).map((server) => server.name)}
        onClose={() => setEditing(null)}
        onSave={async (scope, draft, previous) => {
          await rewrite(scope, (text) => McpJsonEditing.save(text, draft, previous));
          setEditing(null);
        }}
      />
      <AlertDialog open={removing !== null} onOpenChange={(next) => !next && setRemoving(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("servers.deleteTitle", { name: removing?.name ?? "" })}</AlertDialogTitle>
            <AlertDialogDescription>{t("servers.deleteHint", { file: removing?.file ?? "" })}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("skills.cancel")}</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => removing !== null && void rewrite(removing.scope, (text) => McpJsonEditing.remove(text, removing.name)).catch(onError)}
            >
              {t("skills.deleteConfirm")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <TextFileDialog
        port={port}
        path={json === null ? null : fileOf(json.scope)}
        title={t(json?.scope === "project" ? "servers.jsonProject" : "servers.jsonGlobal")}
        description={json === null ? "" : fileOf(json.scope) ?? ""}
        kind="json"
        onClose={() => setJson(null)}
        onSaved={onChanged}
      />
    </PageSection>
  );
}
