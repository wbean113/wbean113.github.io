import { defineCollection, z } from 'astro:content';
import { glob } from 'astro/loaders';

const poems = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/poems' }),
  schema: z.object({
    title: z.string(),
    date: z.string().default(''),
    theme: z.enum(['心绪', '山川', '祈祷', '叙事', '断章']).default('心绪'),
    excerpt: z.string().default(''),
    sourceFile: z.string().default(''),
    manuscriptNote: z.string().default(''),
    order: z.number().default(999),
    hidden: z.boolean().default(false),
  }),
});

const fiction = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/fiction' }),
  schema: z.object({
    title: z.string(),
    date: z.string(),
    chapter: z.string().default(''),
    words: z.string().default(''),
    excerpt: z.string().default(''),
    hidden: z.boolean().default(false),
  }),
});

const projects = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/projects' }),
  schema: z.object({
    title: z.string(),
    date: z.string(),
    stack: z.array(z.string()).default([]),
    repo: z.string().default(''),
    demo: z.string().default(''),
    status: z.string().default('进行中'),
    excerpt: z.string().default(''),
    hidden: z.boolean().default(false),
  }),
});

const travel = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/travel' }),
  schema: z.object({
    title: z.string(),
    date: z.string().default(''),
    location: z.string().default(''),
    cover: z.string().default(''),
    excerpt: z.string().default(''),
    hidden: z.boolean().default(false),
  }),
});

const notes = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/notes' }),
  schema: z.object({
    title: z.string(),
    date: z.string(),
    mood: z.string().default('随笔'),
    excerpt: z.string().default(''),
    hidden: z.boolean().default(false),
  }),
});

export const collections = { poems, fiction, projects, travel, notes };
