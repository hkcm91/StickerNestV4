/**
 * StickerNest - Pipeline Template Service
 *
 * Handles saving, loading, exporting, and importing pipeline templates.
 * Templates are reusable pipeline configurations that can be restored
 * into new Widget Lab sessions.
 *
 * Storage: localStorage (key: stickernest_pipeline_templates)
 */

import type {
  PipelineTemplate,
  PipelineTemplateCategory,
  PipelineTemplateNode,
  PipelineTemplateConnection,
} from '../types/domain';
import type { WidgetLabSession, PlannedNode } from '../types/widgetLabExtended';

// =============================================================================
// CONSTANTS
// =============================================================================

const STORAGE_KEY = 'stickernest_pipeline_templates';
const CURRENT_VERSION = 1;

// =============================================================================
// TYPES
// =============================================================================

export interface SaveTemplateOptions {
  name: string;
  description: string;
  category?: PipelineTemplateCategory;
  tags?: string[];
}

export interface PipelineTemplateServiceResult<T> {
  success: boolean;
  data?: T;
  error?: string;
}

// =============================================================================
// STORAGE HELPERS
// =============================================================================

function loadTemplatesFromStorage(): PipelineTemplate[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) return [];

    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed)) return [];

    // Migration: ensure all templates have version
    return parsed.map((t: PipelineTemplate) => ({
      ...t,
      version: t.version || CURRENT_VERSION,
    }));
  } catch (error) {
    console.error('[PipelineTemplateService] Failed to load templates:', error);
    return [];
  }
}

function saveTemplatesToStorage(templates: PipelineTemplate[]): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(templates));
    return true;
  } catch (error) {
    console.error('[PipelineTemplateService] Failed to save templates:', error);
    return false;
  }
}

// =============================================================================
// SERVICE CLASS
// =============================================================================

export class PipelineTemplateService {
  private static instance: PipelineTemplateService;
  private templates: PipelineTemplate[] = [];

  private constructor() {
    this.templates = loadTemplatesFromStorage();
  }

  static getInstance(): PipelineTemplateService {
    if (!PipelineTemplateService.instance) {
      PipelineTemplateService.instance = new PipelineTemplateService();
    }
    return PipelineTemplateService.instance;
  }

  // ===========================================================================
  // CRUD OPERATIONS
  // ===========================================================================

  /**
   * Get all saved pipeline templates.
   */
  getAllTemplates(): PipelineTemplate[] {
    return [...this.templates];
  }

  /**
   * Get templates by category.
   */
  getTemplatesByCategory(category: PipelineTemplateCategory): PipelineTemplate[] {
    return this.templates.filter(t => t.category === category);
  }

  /**
   * Get a specific template by ID.
   */
  getTemplateById(id: string): PipelineTemplate | undefined {
    return this.templates.find(t => t.id === id);
  }

  /**
   * Search templates by name or tags.
   */
  searchTemplates(query: string): PipelineTemplate[] {
    const lowercaseQuery = query.toLowerCase();
    return this.templates.filter(t =>
      t.name.toLowerCase().includes(lowercaseQuery) ||
      t.description.toLowerCase().includes(lowercaseQuery) ||
      t.tags.some(tag => tag.toLowerCase().includes(lowercaseQuery))
    );
  }

  /**
   * Delete a template by ID.
   */
  deleteTemplate(id: string): PipelineTemplateServiceResult<void> {
    const index = this.templates.findIndex(t => t.id === id);
    if (index === -1) {
      return { success: false, error: 'Template not found' };
    }

    this.templates.splice(index, 1);

    if (saveTemplatesToStorage(this.templates)) {
      return { success: true };
    }
    return { success: false, error: 'Failed to save to storage' };
  }

  /**
   * Update a template's metadata.
   */
  updateTemplate(
    id: string,
    updates: Partial<Pick<PipelineTemplate, 'name' | 'description' | 'category' | 'tags' | 'isFavorite'>>
  ): PipelineTemplateServiceResult<PipelineTemplate> {
    const template = this.templates.find(t => t.id === id);
    if (!template) {
      return { success: false, error: 'Template not found' };
    }

    Object.assign(template, updates, { updatedAt: new Date().toISOString() });

    if (saveTemplatesToStorage(this.templates)) {
      return { success: true, data: template };
    }
    return { success: false, error: 'Failed to save to storage' };
  }

  // ===========================================================================
  // SAVE FROM SESSION
  // ===========================================================================

  /**
   * Create a pipeline template from the current lab session.
   */
  saveFromSession(
    session: WidgetLabSession,
    options: SaveTemplateOptions
  ): PipelineTemplateServiceResult<PipelineTemplate> {
    try {
      const plannedNodes = Array.from(session.plannedNodes.nodes.values());

      if (plannedNodes.length === 0) {
        return { success: false, error: 'No nodes in session to save' };
      }

      // Convert planned nodes to template nodes
      const templateNodes: PipelineTemplateNode[] = plannedNodes.map((node, index) => ({
        id: node.id,
        type: 'planned' as const,
        plannedNodeData: {
          name: node.name,
          description: node.description,
          category: node.suggestedCategory,
          suggestedInputs: node.plannedInputs.map(p => ({
            id: p.id,
            name: p.name,
            type: p.expectedType || 'any',
          })),
          suggestedOutputs: node.plannedOutputs.map(p => ({
            id: p.id,
            name: p.name,
            type: p.expectedType || 'any',
          })),
        },
        label: node.name,
        position: { x: 100 + (index % 3) * 300, y: 100 + Math.floor(index / 3) * 200 },
        inputs: node.plannedInputs.map(p => ({
          id: p.id,
          name: p.name,
          type: p.expectedType || 'any',
        })),
        outputs: node.plannedOutputs.map(p => ({
          id: p.id,
          name: p.name,
          type: p.expectedType || 'any',
        })),
      }));

      // Convert planned connections to template connections
      const templateConnections: PipelineTemplateConnection[] = plannedNodes
        .flatMap(node => node.plannedConnections.map(conn => ({
          id: conn.id,
          sourceNodeId: conn.sourceId,
          sourcePort: conn.sourcePort,
          targetNodeId: node.id,
          targetPort: conn.targetPort,
        })));

      // Calculate complexity based on node count
      const complexity: PipelineTemplate['complexity'] =
        plannedNodes.length <= 2 ? 'simple' :
        plannedNodes.length <= 5 ? 'moderate' : 'complex';

      const now = new Date().toISOString();
      const template: PipelineTemplate = {
        id: `template-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
        name: options.name,
        description: options.description,
        category: options.category || 'custom',
        tags: options.tags || [],
        nodes: templateNodes,
        connections: templateConnections,
        complexity,
        createdAt: now,
        updatedAt: now,
        version: CURRENT_VERSION,
      };

      this.templates.push(template);

      if (saveTemplatesToStorage(this.templates)) {
        return { success: true, data: template };
      }
      return { success: false, error: 'Failed to save to storage' };
    } catch (error) {
      console.error('[PipelineTemplateService] Save error:', error);
      return { success: false, error: 'Failed to create template from session' };
    }
  }

  // ===========================================================================
  // LOAD INTO SESSION
  // ===========================================================================

  /**
   * Load a template's nodes into a session.
   * Returns the planned nodes that can be added to the session.
   */
  loadTemplate(templateId: string): PipelineTemplateServiceResult<{
    nodes: PlannedNode[];
    connections: PipelineTemplateConnection[];
  }> {
    const template = this.getTemplateById(templateId);
    if (!template) {
      return { success: false, error: 'Template not found' };
    }

    try {
      const now = Date.now();

      // Create a mapping from template node IDs to new node IDs
      const idMapping = new Map<string, string>();

      const plannedNodes: PlannedNode[] = template.nodes.map((node, index) => {
        const newId = `planned-${now}-${Math.random().toString(36).slice(2, 8)}`;
        idMapping.set(node.id, newId);

        return {
          id: newId,
          parentId: null,
          name: node.plannedNodeData?.name || node.label,
          description: node.plannedNodeData?.description || '',
          suggestedCategory: node.plannedNodeData?.category as any,
          status: 'described' as const,
          plannedInputs: (node.plannedNodeData?.suggestedInputs || node.inputs).map(p => ({
            id: p.id,
            name: p.name,
            description: '',
            expectedType: p.type,
            required: false,
          })),
          plannedOutputs: (node.plannedNodeData?.suggestedOutputs || node.outputs).map(p => ({
            id: p.id,
            name: p.name,
            description: '',
            expectedType: p.type,
            required: false,
          })),
          plannedConnections: [],
          createdAt: now,
          updatedAt: now,
          order: index,
          tags: [],
        };
      });

      // Remap connection IDs
      const connections: PipelineTemplateConnection[] = template.connections.map(conn => ({
        ...conn,
        id: `conn-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sourceNodeId: idMapping.get(conn.sourceNodeId) || conn.sourceNodeId,
        targetNodeId: idMapping.get(conn.targetNodeId) || conn.targetNodeId,
      }));

      // Add connections to planned nodes
      for (const conn of connections) {
        const targetNode = plannedNodes.find(n => n.id === conn.targetNodeId);
        if (targetNode) {
          targetNode.plannedConnections.push({
            id: conn.id,
            sourceType: 'sibling',
            sourceId: conn.sourceNodeId,
            sourcePort: conn.sourcePort,
            targetPort: conn.targetPort,
          });
        }
      }

      return {
        success: true,
        data: { nodes: plannedNodes, connections },
      };
    } catch (error) {
      console.error('[PipelineTemplateService] Load error:', error);
      return { success: false, error: 'Failed to load template' };
    }
  }

  // ===========================================================================
  // EXPORT/IMPORT
  // ===========================================================================

  /**
   * Export a template to a JSON string for file download.
   */
  exportTemplate(templateId: string): PipelineTemplateServiceResult<string> {
    const template = this.getTemplateById(templateId);
    if (!template) {
      return { success: false, error: 'Template not found' };
    }

    try {
      const exportData = {
        type: 'stickernest-pipeline-template',
        version: CURRENT_VERSION,
        template,
        exportedAt: new Date().toISOString(),
      };

      return { success: true, data: JSON.stringify(exportData, null, 2) };
    } catch (error) {
      return { success: false, error: 'Failed to export template' };
    }
  }

  /**
   * Export all templates to a JSON string.
   */
  exportAllTemplates(): PipelineTemplateServiceResult<string> {
    try {
      const exportData = {
        type: 'stickernest-pipeline-templates-backup',
        version: CURRENT_VERSION,
        templates: this.templates,
        exportedAt: new Date().toISOString(),
      };

      return { success: true, data: JSON.stringify(exportData, null, 2) };
    } catch (error) {
      return { success: false, error: 'Failed to export templates' };
    }
  }

  /**
   * Import a template from a JSON string (file content).
   */
  importTemplate(jsonString: string): PipelineTemplateServiceResult<PipelineTemplate> {
    try {
      const data = JSON.parse(jsonString);

      if (data.type === 'stickernest-pipeline-template' && data.template) {
        // Single template import
        const template: PipelineTemplate = {
          ...data.template,
          id: `template-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          version: CURRENT_VERSION,
        };

        this.templates.push(template);

        if (saveTemplatesToStorage(this.templates)) {
          return { success: true, data: template };
        }
        return { success: false, error: 'Failed to save imported template' };
      }

      return { success: false, error: 'Invalid template format' };
    } catch (error) {
      console.error('[PipelineTemplateService] Import error:', error);
      return { success: false, error: 'Failed to parse template file' };
    }
  }

  /**
   * Import multiple templates from a backup JSON string.
   */
  importTemplatesBackup(jsonString: string): PipelineTemplateServiceResult<PipelineTemplate[]> {
    try {
      const data = JSON.parse(jsonString);

      if (data.type === 'stickernest-pipeline-templates-backup' && Array.isArray(data.templates)) {
        const importedTemplates: PipelineTemplate[] = data.templates.map((t: PipelineTemplate) => ({
          ...t,
          id: `template-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
          version: CURRENT_VERSION,
        }));

        this.templates.push(...importedTemplates);

        if (saveTemplatesToStorage(this.templates)) {
          return { success: true, data: importedTemplates };
        }
        return { success: false, error: 'Failed to save imported templates' };
      }

      return { success: false, error: 'Invalid backup format' };
    } catch (error) {
      console.error('[PipelineTemplateService] Import backup error:', error);
      return { success: false, error: 'Failed to parse backup file' };
    }
  }

  // ===========================================================================
  // UTILITIES
  // ===========================================================================

  /**
   * Download a template as a JSON file.
   */
  downloadTemplate(templateId: string): void {
    const result = this.exportTemplate(templateId);
    if (!result.success || !result.data) {
      console.error('[PipelineTemplateService] Failed to export template for download');
      return;
    }

    const template = this.getTemplateById(templateId);
    const filename = `${template?.name?.replace(/[^a-z0-9]/gi, '-').toLowerCase() || 'template'}.json`;

    this.downloadJsonFile(result.data, filename);
  }

  /**
   * Download all templates as a backup file.
   */
  downloadAllTemplates(): void {
    const result = this.exportAllTemplates();
    if (!result.success || !result.data) {
      console.error('[PipelineTemplateService] Failed to export templates for download');
      return;
    }

    const filename = `stickernest-pipeline-templates-${new Date().toISOString().split('T')[0]}.json`;
    this.downloadJsonFile(result.data, filename);
  }

  /**
   * Trigger a file download.
   */
  private downloadJsonFile(content: string, filename: string): void {
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  /**
   * Clear all templates (for debugging/reset).
   */
  clearAllTemplates(): void {
    this.templates = [];
    localStorage.removeItem(STORAGE_KEY);
  }
}

// =============================================================================
// SINGLETON EXPORT
// =============================================================================

export const pipelineTemplateService = PipelineTemplateService.getInstance();

export default pipelineTemplateService;
