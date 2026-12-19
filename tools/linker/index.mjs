import { createEs2015LinkerPlugin } from '@angular/compiler-cli/linker/babel';
import { NodeJSFileSystem, ConsoleLogger, LogLevel } from '@angular/compiler-cli';
import { transformAsync } from '@babel/core';
import { readFileSync } from 'node:fs';

export const angularLinker = {
  name: 'angular-linker',
  setup(build) {
    const linker = createEs2015LinkerPlugin({
      fileSystem: new NodeJSFileSystem(),
      logger: new ConsoleLogger(LogLevel.warn),
      linkerJitMode: false,
    });
    build.onLoad({ filter: /neural-ui-core-table.*\.mjs$/ }, async ({ path }) => {
      const source = readFileSync(path, 'utf8');
      if (!source.includes('deferBlockDependencies')) return;
      const result = await transformAsync(source, {
        filename: path,
        plugins: [linker],
        configFile: false,
        babelrc: false,
      });
      return { contents: result.code, loader: 'js' };
    });
  },
};
