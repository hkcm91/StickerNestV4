/**
 * Script to create a To-Do List schema
 * 
 * Run this in the browser console while logged in to create the schema.
 */

async function createTodoSchema() {
    // Get the schema registry store
    const { useSchemaRegistryStore } = await import('./src/state/useSchemaRegistryStore');
    const { useDatabaseManagerStore } = await import('./src/state/useDatabaseManagerStore');

    const createSchema = useSchemaRegistryStore.getState().createSchema;
    const addDataSource = useDatabaseManagerStore.getState().addDataSource;

    const todoSchema = {
        namespace: 'user',
        name: 'todos',
        displayName: 'To-Do List',
        description: 'Task management and to-do tracking',
        visibility: 'private',
        fields: [
            {
                name: 'title',
                type: 'text',
                displayName: 'Task Title',
                required: true,
                description: 'The main task description'
            },
            {
                name: 'description',
                type: 'text',
                displayName: 'Description',
                required: false,
                description: 'Additional details about the task'
            },
            {
                name: 'status',
                type: 'text',
                displayName: 'Status',
                required: true,
                defaultValue: 'todo',
                description: 'Current status: todo, in_progress, done'
            },
            {
                name: 'priority',
                type: 'text',
                displayName: 'Priority',
                required: false,
                defaultValue: 'medium',
                description: 'Priority level: low, medium, high, urgent'
            },
            {
                name: 'due_date',
                type: 'date',
                displayName: 'Due Date',
                required: false,
                description: 'When the task should be completed'
            },
            {
                name: 'completed_at',
                type: 'date',
                displayName: 'Completed At',
                required: false,
                description: 'When the task was completed'
            },
            {
                name: 'tags',
                type: 'text',
                displayName: 'Tags',
                required: false,
                description: 'Comma-separated tags for categorization'
            },
            {
                name: 'assigned_to',
                type: 'text',
                displayName: 'Assigned To',
                required: false,
                description: 'Person responsible for the task'
            },
            {
                name: 'estimated_hours',
                type: 'number',
                displayName: 'Estimated Hours',
                required: false,
                description: 'Estimated time to complete (in hours)'
            },
            {
                name: 'is_recurring',
                type: 'boolean',
                displayName: 'Recurring Task',
                required: false,
                defaultValue: false,
                description: 'Whether this task repeats'
            }
        ]
    };

    try {
        console.log('Creating To-Do List schema...');
        const schema = await createSchema(todoSchema);

        // Add to database manager
        addDataSource({
            id: schema.id ?? `schema:${schema.namespace}.${schema.name}`,
            type: 'schema',
            name: schema.name,
            displayName: schema.displayName ?? schema.name,
            namespace: schema.namespace,
            description: schema.description,
            fieldCount: schema.fields.length,
            recordCount: 0,
            lastUpdated: schema.updatedAt ?? null,
            status: 'active',
            icon: schema.icon,
        });

        console.log('✅ To-Do List schema created successfully!');
        console.log('Schema:', schema);
        return schema;
    } catch (error) {
        console.error('❌ Failed to create schema:', error);
        throw error;
    }
}

// Export for use
export { createTodoSchema };
