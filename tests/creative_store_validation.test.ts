import { describe, it, expect, beforeEach } from 'vitest';
import {
  resetCreativeStoreForTests,
  createProject,
  updateProject,
  getProject,
} from '../server/adCreativeStore';

function makeProject() {
  return createProject({
    advertiserId: 'adv_1',
    advertiserUsername: '@adv',
    name: 'Locandina',
    type: 'banner',
    canvasState: { layers: [] },
    width: 1080,
    height: 1080,
    format: 'poster',
  });
}

describe('updateProject', () => {
  beforeEach(() => resetCreativeStoreForTests());

  it('aggiorna i campi consentiti', () => {
    const project = makeProject();
    const updated = updateProject(project.id, {
      name: 'Nuovo nome',
      width: 720,
      height: 1280,
      status: 'exported',
      exportedUrl: '/uploads/locandina.png',
      mimeType: 'image/png',
    });

    expect(updated?.name).toBe('Nuovo nome');
    expect(updated?.width).toBe(720);
    expect(updated?.height).toBe(1280);
    expect(updated?.status).toBe('exported');
    expect(updated?.exportedUrl).toBe('/uploads/locandina.png');
  });

  it('non permette di sovrascrivere identita e date (mass assignment)', () => {
    const project = makeProject();
    const malicious = {
      id: 'altro_id',
      advertiserId: 'altro_adv',
      type: 'video',
      createdAt: 1,
      updatedAt: 1,
      status: 'draft',
    } as never;

    updateProject(project.id, malicious);

    const stored = getProject(project.id);
    expect(stored?.id).toBe(project.id);
    expect(stored?.advertiserId).toBe('adv_1');
    expect(stored?.type).toBe('banner');
    expect(stored?.createdAt).toBe(project.createdAt);
    expect(stored?.updatedAt).toBeGreaterThanOrEqual(project.createdAt);
  });

  it('rifiuta stato, dimensioni e url non validi', () => {
    const project = makeProject();
    updateProject(project.id, {
      status: 'pubblicato' as never,
      width: -5,
      height: Number.NaN,
      exportedUrl: 'javascript:alert(1)',
      canvasState: [] as never,
    });

    const stored = getProject(project.id);
    expect(stored?.status).toBe('draft');
    expect(stored?.width).toBe(1080);
    expect(stored?.height).toBe(1080);
    expect(stored?.exportedUrl).toBeUndefined();
    expect(stored?.canvasState).toEqual({ layers: [] });
  });

  it('rifiuta nomi oltre il limite', () => {
    const project = makeProject();
    updateProject(project.id, { name: 'a'.repeat(201) });
    expect(getProject(project.id)?.name).toBe('Locandina');
  });

  it('accetta i data URL di soli media', () => {
    const project = makeProject();
    updateProject(project.id, { exportedUrl: 'data:image/png;base64,abc' });
    expect(getProject(project.id)?.exportedUrl).toBe('data:image/png;base64,abc');
  });

  it('accetta solo http/https per gli url assoluti', () => {
    const project = makeProject();
    updateProject(project.id, { exportedUrl: 'data:text/html,<script>alert(1)</script>' });
    expect(getProject(project.id)?.exportedUrl).toBeUndefined();

    updateProject(project.id, { exportedUrl: 'https://cdn.example.com/file.png' });
    expect(getProject(project.id)?.exportedUrl).toBe('https://cdn.example.com/file.png');
  });
});
