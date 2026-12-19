import { describe, it, expect } from 'vitest';
import { resolveCreatorMediaSource } from '../src/lib/freeServicesConfig';

describe('resolveCreatorMediaSource — host archive.org', () => {
  it('accetta i link /details/ sul dominio esatto', () => {
    const resolved = resolveCreatorMediaSource('https://archive.org/details/video-demo');
    expect(resolved?.kind).toBe('archive_embed');
    expect(resolved?.url).toBe('https://archive.org/embed/video-demo');
    expect(resolved?.isEmbed).toBe(true);
  });

  it('accetta il sottodominio www', () => {
    const resolved = resolveCreatorMediaSource('https://www.archive.org/details/altro-video');
    expect(resolved?.kind).toBe('archive_embed');
  });

  it('non accetta domini che contengono archive.org come sottostringa', () => {
    const malicious = resolveCreatorMediaSource('https://archive.org.evil.example/details/video');
    expect(malicious?.kind).not.toBe('archive_embed');

    const prefissato = resolveCreatorMediaSource('https://notarchive.org/details/video');
    expect(prefissato?.kind).not.toBe('archive_embed');
  });

  it('non accetta archive.org come sottodominio di un altro host', () => {
    const resolved = resolveCreatorMediaSource('https://archive.org.attacker.test/details/video');
    expect(resolved?.kind).not.toBe('archive_embed');
  });

  it('accetta i link /embed/ solo sul dominio esatto', () => {
    const ok = resolveCreatorMediaSource('https://archive.org/embed/video-demo');
    expect(ok?.kind).toBe('archive_embed');

    const ko = resolveCreatorMediaSource('https://archive.org.evil.example/embed/video-demo');
    expect(ko?.kind).not.toBe('archive_embed');
  });
});
