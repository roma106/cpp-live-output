import * as vscode from 'vscode';
import { exec } from 'child_process';
import * as path from 'path';

export function activate(context: vscode.ExtensionContext) {
    console.log('Extension activated!');

    let disposable = vscode.commands.registerCommand('cpp-live.startLiveOutput', () => {
        FileSavedPanel.createOrShow(context.extensionUri);
    });

    context.subscriptions.push(disposable);

    vscode.workspace.onDidSaveTextDocument((document) => {
        if (document.languageId === 'cpp') {
            const filePath = document.fileName;
			if (!validateFile(document)) {
				FileSavedPanel.postMessage("Ignoring compilation while std::cin found.");
				return;
			}
			compileAndRun(filePath);
        }
    });
}

function validateFile(document: vscode.TextDocument):boolean{
    let lines = document.getText().split('\n');
    let res = true;
    lines.forEach(line => {
        if (!line.includes('//')){
            if (line.includes("std::cin")||line.includes("cin")){
                res=false;
                return;
            }
        }
    });
    return res;
}

function compileAndRun(filePath: string) {
    const dir = path.dirname(filePath);
    const fileName = path.basename(filePath, '.cpp');
    const outputLines: string[] = [];
	

    exec(`g++ "${filePath}" -o "${path.join(dir, fileName)}"`, (error) => {
        if (error) {
            outputLines.push(`Error compiling: ${error.message}`);
            FileSavedPanel.postMessage(outputLines.join('<br/>'));
            return;
        }

        exec(`"${path.join(dir, fileName)}"`, (execError, stdout) => {
            if (execError) {
                outputLines.push(`Error running: ${execError.message}`);
            } else {
                const lines = stdout.split('\n');
				lines.pop();
                lines.forEach((line, index) => {
                    outputLines[index] = `>> ${line}`;
                });
            }
            
            // Обновляем панель с выводом
            FileSavedPanel.postMessage(outputLines.join('<br/>'));
        });
    });
}

class FileSavedPanel {
    public static currentPanel: FileSavedPanel | undefined;
    private readonly _panel: vscode.WebviewPanel;

    public static createOrShow(extensionUri: vscode.Uri) {
        const column = vscode.window.activeTextEditor
            ? vscode.window.activeTextEditor.viewColumn
            : undefined;

        if (FileSavedPanel.currentPanel) {
            FileSavedPanel.currentPanel._panel.reveal(column);
            return;
        }

        const panel = vscode.window.createWebviewPanel(
            'fileSaved',
            'File Saved Info',
            vscode.ViewColumn.Two,
            { enableScripts: true }
        );
        FileSavedPanel.currentPanel = new FileSavedPanel(panel);
        panel.webview.html = FileSavedPanel.getHtml();
        panel.onDidDispose(() => {
            FileSavedPanel.currentPanel = undefined;
        });
    }

    constructor(panel: vscode.WebviewPanel) {
        this._panel = panel;
    }

    public static postMessage(content: string) {
        if (FileSavedPanel.currentPanel) {
            FileSavedPanel.currentPanel._panel.webview.html = FileSavedPanel.getHtml(content);
        }
    }

    private static getHtml(content: string = ''): string {
        return `
            <html>
                <body>
                    <p>${content}</p>
                </body>
            </html>
        `;
    }
}

export function deactivate() {}