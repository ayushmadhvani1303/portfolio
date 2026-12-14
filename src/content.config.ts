import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

// One Markdown file per project in src/content/work/. Images live in src/assets/work/<slug>/.
const work = defineCollection({
  loader: glob({ pattern: '*.md', base: './src/content/work' }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      client: z.string().default('Personal project, AYMAVE'),
      category: z.string(),
      year: z.number(),
      order: z.number(),
      featured: z.boolean().default(true),
      summary: z.string(),
      software: z.array(z.string()),
      deliverables: z.array(z.string()),
      cover: image(),
      coverAlt: z.string(),
      detail: image().optional(),
      detailAlt: z.string().optional(),
      gallery: z.array(
        z.object({
          src: image(),
          alt: z.string(),
          caption: z.string(),
          size: z.enum(['full', 'wide', 'half', 'tall']).default('half'),
        })
      ),
      model: z.string().optional(),
      video: z
        .object({ src: z.string(), poster: image().optional(), caption: z.string(), vertical: z.boolean().default(true) })
        .optional(),
    }),
});

export const collections = { work };
