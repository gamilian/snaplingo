import { describe, expect, it } from 'vitest';

import {
  createTauriBuildEnvironment,
  findAttachedDiskImageDevices,
  isTransientDiskImageError,
  retryDiskImageOperation,
} from './macos-disk-image.mjs';

describe('macOS disk image attachments', () => {
  it('finds only the whole-disk device attached from the requested image path', () => {
    const info = `
================================================
image-path      : /tmp/other.dmg
/dev/disk4\tGUID_partition_scheme
/dev/disk4s1\tApple_APFS
================================================
image-path      : /tmp/SnapLingo.dmg
/dev/disk5\tGUID_partition_scheme
/dev/disk5s1\tApple_APFS
/dev/disk8\tApple_APFS
`;

    expect(findAttachedDiskImageDevices(info, '/tmp/SnapLingo.dmg')).toEqual([
      '/dev/disk5',
    ]);
  });

  it('retries a transient attach failure before returning the mount output', () => {
    let calls = 0;
    const failures: number[] = [];

    const output = retryDiskImageOperation(
      () => {
        calls += 1;
        if (calls < 3) throw new Error('resource temporarily unavailable');
        return '/Volumes/SnapLingo';
      },
      (attempt) => failures.push(attempt),
    );

    expect(output).toBe('/Volumes/SnapLingo');
    expect(failures).toEqual([1, 2]);
  });

  it('keeps the last attach failure', () => {
    expect(() =>
      retryDiskImageOperation(
        () => {
          throw new Error('still unavailable');
        },
        () => {},
        2,
      ),
    ).toThrow('still unavailable');
  });

  it('retries transient disk image creation errors and stops immediately on non-transient errors', () => {
    let transientCalls = 0;
    const failures: number[] = [];

    const result = retryDiskImageOperation(
      () => {
        transientCalls += 1;
        if (transientCalls < 3) {
          throw new Error('/usr/bin/hdiutil failed:\nhdiutil: create failed - Resource busy');
        }
        return 'created.dmg';
      },
      (attempt) => failures.push(attempt),
      5,
      isTransientDiskImageError,
    );

    expect(result).toBe('created.dmg');
    expect(failures).toEqual([1, 2]);

    let nonTransientCalls = 0;
    expect(() =>
      retryDiskImageOperation(
        () => {
          nonTransientCalls += 1;
          throw new Error('invalid argument');
        },
        () => {},
        5,
        isTransientDiskImageError,
      ),
    ).toThrow('invalid argument');
    expect(nonTransientCalls).toBe(1);
  });
});

describe('Tauri build environment', () => {
  it('skips redundant Finder automation and repairs the unsupported macOS locale', () => {
    expect(createTauriBuildEnvironment('darwin', {
      CI: 'false',
      LANG: 'C.UTF-8',
      LC_ALL: 'C.UTF-8',
      TAURI_BUNDLER_DMG_IGNORE_CI: 'true',
    })).toEqual({
      CI: 'true',
      LANG: 'en_US.UTF-8',
      LC_ALL: 'en_US.UTF-8',
      TAURI_BUNDLER_DMG_IGNORE_CI: 'false',
    });
  });

  it('does not change the build environment on other platforms', () => {
    expect(createTauriBuildEnvironment('linux', { CI: 'false' })).toEqual({
      CI: 'false',
    });
  });
});
