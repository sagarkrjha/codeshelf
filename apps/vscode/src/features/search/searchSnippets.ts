import * as vscode from 'vscode';
import { rankSnippetsWithReasons, type Snippet } from '@codeshelf/shared';
import type { SnippetsStorage } from '../../shared/storage';
import type { SnippetTreeItem } from '../explorer/snippetsTree';

export function registerSearchCommands(
  storage: SnippetsStorage
) {
  // Helper to extract snippet from command args
  const resolveSnippet = (snippetArg?: Snippet | SnippetTreeItem): Snippet | undefined => {
    if (snippetArg && 'code' in snippetArg) {
      return snippetArg;
    }
    if (snippetArg && 'snippet' in snippetArg && snippetArg.snippet) {
      return snippetArg.snippet;
    }
    return undefined;
  };

  // Command: Copy Code
  const copySnippetCommand = vscode.commands.registerCommand(
    'codeshelf.copySnippet',
    async (itemArg?: Snippet | SnippetTreeItem) => {
      const target = resolveSnippet(itemArg);
      if (target) {
        await vscode.env.clipboard.writeText(target.code);
        vscode.window.showInformationMessage(`CodeShelf: Copied "${target.title}" code to clipboard.`);
      }
    }
  );

  // Command: Copy Code as Markdown
  const copySnippetAsMarkdownCommand = vscode.commands.registerCommand(
    'codeshelf.copySnippetAsMarkdown',
    async (itemArg?: Snippet | SnippetTreeItem) => {
      const target = resolveSnippet(itemArg);
      if (target) {
        const md = `\`\`\`${target.language}\n${target.code}\n\`\`\``;
        await vscode.env.clipboard.writeText(md);
        vscode.window.showInformationMessage(
          `CodeShelf: Copied "${target.title}" as Markdown code block.`
        );
      }
    }
  );

  // Command: Search Snippets (single-step live contextual QuickPick)
  const searchSnippetsCommand = vscode.commands.registerCommand(
    'codeshelf.searchSnippets',
    async () => {
      const snippets = storage.getSnippets();
      if (snippets.length === 0) {
        vscode.window.showInformationMessage('No snippets saved yet in CodeShelf.');
        return;
      }

      type SnippetPickItem = vscode.QuickPickItem & { snippet: Snippet };
      const buildItems = (query: string): SnippetPickItem[] => {
        const ranked = rankSnippetsWithReasons(query, snippets);
        return ranked.map(({ snippet: s, matchReasons }) => {
          const folderOrCat = s.folder || s.category;
          const tagsStr = s.tags && s.tags.length > 0 ? ` • #${s.tags.join(' #')}` : '';
          const reasonStr = matchReasons.length > 0 ? ` • matched: ${matchReasons.join(', ')}` : '';
          const contextLine = s.problemStatement
            ? `Problem: ${s.problemStatement}`
            : s.code.split(/\r?\n/)[0] || '';
          const limitSuffix = s.limitations ? ` | Limits: ${s.limitations}` : '';
          const sourceSuffix = s.sourceUrl ? ` | Source: ${s.sourceUrl}` : '';
          return {
            label: s.title,
            description: `[${s.language}]${folderOrCat ? ` • ${folderOrCat}` : ''}${tagsStr}${reasonStr}`,
            detail: `${contextLine}${limitSuffix}${sourceSuffix}`,
            buttons: [
              { iconPath: new vscode.ThemeIcon('copy'), tooltip: 'Copy code' },
              ...(s.sourceUrl
                ? [{ iconPath: new vscode.ThemeIcon('link-external'), tooltip: 'Open source URL' }]
                : []),
            ],
            snippet: s,
          };
        });
      };

      const qp = vscode.window.createQuickPick<SnippetPickItem>();
      qp.placeholder = 'Search by problem, language, tag, or code — Enter inserts at cursor';
      qp.matchOnDescription = true;
      qp.matchOnDetail = true;
      qp.items = buildItems('');

      qp.onDidChangeValue((value) => {
        qp.items = buildItems(value);
      });

      qp.onDidTriggerItemButton(async (e) => {
        const target = e.item.snippet;
        if (e.button.tooltip === 'Copy code') {
          vscode.commands.executeCommand('codeshelf.copySnippet', target);
          qp.hide();
        } else if (e.button.tooltip === 'Open source URL' && target.sourceUrl) {
          await vscode.env.openExternal(vscode.Uri.parse(target.sourceUrl));
        }
      });

      qp.onDidAccept(() => {
        const selected = qp.selectedItems[0];
        qp.hide();
        if (!selected) return;
        vscode.commands.executeCommand('codeshelf.insertSnippet', selected.snippet);
      });

      qp.onDidHide(() => qp.dispose());
      qp.show();
    }
  );

  // Command: Insert Snippet
  const insertSnippetCommand = vscode.commands.registerCommand(
    'codeshelf.insertSnippet',
    async (snippetArg?: Snippet | SnippetTreeItem) => {
      const editor = vscode.window.activeTextEditor;
      if (!editor) {
        vscode.window.showInformationMessage('No active editor to insert snippet into.');
        return;
      }

      let snippet = resolveSnippet(snippetArg);
      if (!snippet) {
        const snippets = storage.getSnippets();
        if (snippets.length === 0) {
          vscode.window.showInformationMessage('No snippets available to insert.');
          return;
        }

        const items = snippets.map((s) => ({
          label: s.title,
          description: `(${s.language})`,
          detail: s.code.split(/\r?\n/)[0],
          snippet: s,
        }));

        const selected = await vscode.window.showQuickPick(items, {
          placeHolder: 'Select a snippet to insert at cursor position...',
        });

        if (selected) {
          snippet = selected.snippet;
        }
      }

      if (snippet) {
        await editor.edit((editBuilder) => {
          editBuilder.insert(editor.selection.active, snippet!.code);
        });
      }
    }
  );

  // Command: Delete Snippet
  const deleteSnippetCommand = vscode.commands.registerCommand(
    'codeshelf.deleteSnippet',
    async (itemArg?: Snippet | SnippetTreeItem) => {
      const target = resolveSnippet(itemArg);
      if (!target) return;

      const confirm = await vscode.window.showWarningMessage(
        `Are you sure you want to delete snippet "${target.title}"?`,
        { modal: true },
        'Delete'
      );

      if (confirm === 'Delete') {
        const deleted = await storage.deleteSnippetById(target.id);
        if (deleted) {
          vscode.window.showInformationMessage(`Deleted snippet "${target.title}".`);
        } else {
          vscode.window.showWarningMessage(`Snippet "${target.title}" was already removed or could not be deleted.`);
        }
      }
    }
  );

  return [
    searchSnippetsCommand,
    insertSnippetCommand,
    copySnippetCommand,
    copySnippetAsMarkdownCommand,
    deleteSnippetCommand,
  ];
}
