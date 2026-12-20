import type * as React from 'react';
import { render } from 'react-email';

export async function renderEmailTemplate(element: React.ReactElement): Promise<{
  html: string;
  text: string;
}> {
  const [html, text] = await Promise.all([
    render(element),
    render(element, { plainText: true }),
  ]);

  return { html, text };
}
