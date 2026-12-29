import { describe, expect, mock, test } from 'bun:test';
import { join } from 'node:path';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { QuotaFileEntry } from '@/features/quota/logic';

const cssModuleProxy = () => ({
  default: new Proxy({}, { get: (_, key) => (typeof key === 'string' ? key : undefined) }),
});

mock.module(
  join(import.meta.dir, '../src/features/quota/components/QuotaBody.module.scss'),
  cssModuleProxy
);
mock.module(
  join(import.meta.dir, '../src/features/quota/components/QuotaCard.module.scss'),
  cssModuleProxy
);

const { I18nextProvider } = await import('react-i18next');
const { default: i18n } = await import('@/i18n');
const { QuotaCard } = await import('@/features/quota/components/QuotaCard');

const translations = i18n.cloneInstance({ lng: 'en' });

const renderCard = (entry: QuotaFileEntry) =>
  renderToStaticMarkup(
    createElement(
      I18nextProvider,
      { i18n: translations },
      createElement(QuotaCard, {
        entry,
        resolvedTheme: 'light',
        canRefresh: true,
        resetting: false,
        onRefresh: () => {},
        onReset: () => {},
      })
    )
  );

describe('QuotaCard account display name', () => {
  test('prefers trimmed email over projectId and getQuotaDisplayName fallback', () => {
    const markup = renderCard({
      type: 'codex',
      file: {
        name: 'codex-abc12345-demo-team.json',
        provider: 'codex',
        email: '  demo@example.test  ',
        projectId: 'demo-project',
      },
    });

    expect(markup).toContain(
      '<span class="fileName" title="demo@example.test">demo@example.test</span>'
    );
    expect(markup).not.toContain('demo-project');
    expect(markup).not.toContain('codex-abc12345-demo-team.json');
  });

  test('uses trimmed projectId when email is absent, blank, or non-string', () => {
    for (const email of [undefined, '   ', 42 as unknown as string]) {
      const markup = renderCard({
        type: 'antigravity',
        file: {
          name: 'antigravity-raw.json',
          provider: 'antigravity',
          email,
          projectId: '  demo-project  ',
        },
      });

      expect(markup).toContain('<span class="fileName" title="demo-project">demo-project</span>');
      expect(markup).not.toContain('antigravity-raw.json');
    }
  });

  test('falls back to getQuotaDisplayName when email and projectId are absent without leaking account', () => {
    const codexMarkup = renderCard({
      type: 'codex',
      file: {
        name: 'codex-raw.json',
        provider: 'codex',
        email: '   ',
        projectId: '   ',
        account: 'secret-api-key',
      },
    });
    expect(codexMarkup).toContain(
      '<span class="fileName" title="codex-raw.json">codex-raw.json</span>'
    );
    expect(codexMarkup).not.toContain('secret-api-key');

    const devinMarkup = renderCard({
      type: 'devin',
      file: {
        name: 'shared.json',
        provider: 'devin',
        authIndex: '42',
        account: 'secret-api-key',
      },
    });
    expect(devinMarkup).toContain(
      '<span class="fileName" title="shared.json · 42">shared.json · 42</span>'
    );
    expect(devinMarkup).not.toContain('secret-api-key');
  });
});
