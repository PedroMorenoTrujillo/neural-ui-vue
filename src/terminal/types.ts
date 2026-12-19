export interface NeuTerminalLine {
  text: string;
  kind?: 'output' | 'error' | 'info';
}
export interface NeuTerminalCommand {
  command: string;
}
