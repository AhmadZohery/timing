// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { renderInsightHtml } from './safeHtml';

describe('renderInsightHtml', () => {
  it('converts **bold** to <strong>bold</strong>', () => {
    expect(renderInsightHtml('**bold**')).toBe('<strong>bold</strong>');
    expect(renderInsightHtml('Focus on **Fajr** today')).toBe(
      'Focus on <strong>Fajr</strong> today'
    );
  });

  it('strips <img src=x onerror=alert(1)> and <script> payloads', () => {
    const imgResult = renderInsightHtml('Hello <img src=x onerror=alert(1)> world');
    expect(imgResult).not.toContain('<img');
    expect(imgResult).not.toContain('onerror');
    expect(imgResult).toBe('Hello  world');

    const scriptResult = renderInsightHtml('Safe <script>alert(1)</script> text');
    expect(scriptResult).not.toContain('<script');
    expect(scriptResult).not.toContain('alert');
    expect(scriptResult).toBe('Safe  text');
  });

  it('strips attributes from allowed tags', () => {
    expect(renderInsightHtml('<strong onclick="alert(1)" class="x">hi</strong>')).toBe(
      '<strong>hi</strong>'
    );
  });
});
