import { describe, expect, it } from 'vitest';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { HelperGenerator } from '../../src/command/generator/HelperGenerator.js';
import { CommandUtil } from '../../src/command/CommandUtil.js';

describe('HelperGenerator.remove', () => {
  it('removes generated helpers when the supplied name is lowercase', async () => {
    const generator = new HelperGenerator();
    const name = `helper-removal-test-${Date.now()}-${process.pid}`;
    const helperFile = path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      '../../src/helper',
      `${CommandUtil.camelize(name, true)}Helper.js`
    );

    try {
      await generator.generate(name);
      expect(generator.listHelpers()).toContain(CommandUtil.camelize(name, true));

      await generator.remove(name);

      expect(generator.listHelpers()).not.toContain(CommandUtil.camelize(name, true));
      await expect(fs.access(helperFile)).rejects.toMatchObject({ code: 'ENOENT' });
    } finally {
      await fs.rm(helperFile, { force: true });
    }
  });
});
