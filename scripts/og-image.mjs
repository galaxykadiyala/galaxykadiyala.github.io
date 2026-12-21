#!/usr/bin/env node
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'fs';
import { join } from 'path';
import satori from 'satori';
import { Resvg } from '@resvg/resvg-js';

const allMode = process.argv.includes('--all');
const defaultMode = process.argv.includes('--default');
const slugArg = process.argv[2];

if (!allMode && !defaultMode && !slugArg) {
  console.error('Usage: npm run og-image -- <post-slug>');
  console.error('       npm run og-image -- --all');
  console.error('       npm run og-image -- --default');
  process.exit(1);
}

const blogDir = join(process.cwd(), 'src/content/blog');
const outDir = join(process.cwd(), 'public/og');
mkdirSync(outDir, { recursive: true });

// Satori requires TTF/OTF/WOFF — not WOFF2. Load once at startup.
const fontData = readFileSync(
  join(process.cwd(), 'node_modules/@fontsource/plus-jakarta-sans/files/plus-jakarta-sans-latin-700-normal.woff')
);

function parseTitle(content) {
  const m = content.match(/^title:\s*["']?(.+?)["']?\s*$/m);
  return m ? m[1] : null;
}

async function generate(file, fixedTitle, fixedOut) {
  const content = file ? readFileSync(join(blogDir, file), 'utf8') : '';
  const title = fixedTitle ?? parseTitle(content);
  if (!title) {
    console.error(`Error: could not parse title from ${file}`);
    process.exit(1);
  }
  const fileSlug = file ? file.replace(/^\d{4}-\d{2}-\d{2}-/, '').replace(/\.mdx?$/, '') : 'default';
  const outPath = fixedOut ?? join(outDir, `${fileSlug}.png`);

  try {
    const svg = await satori(
      {
        type: 'div',
        props: {
          style: {
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            background: '#0a0a0a',
            padding: 80,
            fontFamily: 'Plus Jakarta Sans',
          },
          children: [
            {
              type: 'div',
              props: {
                style: {
                  color: '#f5f0e8',
                  fontSize: title.length > 50 ? 60 : 72,
                  fontWeight: 700,
                  lineHeight: 1.1,
                  maxWidth: 1000,
                },
                children: title,
              },
            },
            {
              type: 'div',
              props: {
                style: { color: '#888888', fontSize: 32 },
                children: 'galaxykadiyala.github.io',
              },
            },
          ],
        },
      },
      {
        width: 1200,
        height: 630,
        fonts: [
          {
            name: 'Plus Jakarta Sans',
            data: fontData,
            weight: 700,
            style: 'normal',
          },
        ],
      }
    );

    const resvg = new Resvg(svg, { fitTo: { mode: 'width', value: 1200 } });
    writeFileSync(outPath, resvg.render().asPng());
    console.log(`✓ ${outPath}`);
  } catch (err) {
    console.error(`Error generating OG image for ${file}:`);
    console.error(err.message ?? err);
    process.exit(1);
  }
}

const files = readdirSync(blogDir).filter((f) => f.endsWith('.md') || f.endsWith('.mdx'));

if (defaultMode) {
  await generate(null, 'Galaxy Kadiyala — TPM · AI · Systems', join(process.cwd(), 'public/og-image.png'));
} else if (allMode) {
  for (const file of files) await generate(file);
} else {
  const match = files.find((f) => f.includes(slugArg));
  if (!match) {
    console.error(`Error: no blog post matching "${slugArg}"`);
    process.exit(1);
  }
  await generate(match);
}
