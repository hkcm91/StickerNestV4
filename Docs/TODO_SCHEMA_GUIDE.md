# Creating Your To-Do List Schema

## Quick Start - Using the UI

1. **Open the Database Manager**
   - Click "More Tools" in the toolbar
   - Select "Database" 
   - Click on the "Sources" tab

2. **Create New Schema**
   - Click the "+" or "Create Schema" button
   - Fill in the basic information:
     - **Namespace**: `user`
     - **Name**: `todos` (will auto-convert to snake_case)
     - **Display Name**: `To-Do List`
     - **Description**: `Task management and to-do tracking`

3. **Add Fields** (in order):

   ### Field 1: Task Title
   - **Name**: `title`
   - **Type**: `text`
   - **Display Name**: `Task Title`
   - **Required**: ✅ Yes
   - **Description**: `The main task description`

   ### Field 2: Description
   - **Name**: `description`
   - **Type**: `text`
   - **Display Name**: `Description`
   - **Required**: ❌ No
   - **Description**: `Additional details about the task`

   ### Field 3: Status
   - **Name**: `status`
   - **Type**: `text`
   - **Display Name**: `Status`
   - **Required**: ✅ Yes
   - **Default Value**: `todo`
   - **Description**: `Current status: todo, in_progress, done`

   ### Field 4: Priority
   - **Name**: `priority`
   - **Type**: `text`
   - **Display Name**: `Priority`
   - **Required**: ❌ No
   - **Default Value**: `medium`
   - **Description**: `Priority level: low, medium, high, urgent`

   ### Field 5: Due Date
   - **Name**: `due_date`
   - **Type**: `date`
   - **Display Name**: `Due Date`
   - **Required**: ❌ No
   - **Description**: `When the task should be completed`

   ### Field 6: Completed At
   - **Name**: `completed_at`
   - **Type**: `date`
   - **Display Name**: `Completed At`
   - **Required**: ❌ No
   - **Description**: `When the task was completed`

   ### Field 7: Tags
   - **Name**: `tags`
   - **Type**: `text`
   - **Display Name**: `Tags`
   - **Required**: ❌ No
   - **Description**: `Comma-separated tags for categorization`

   ### Field 8: Assigned To
   - **Name**: `assigned_to`
   - **Type**: `text`
   - **Display Name**: `Assigned To`
   - **Required**: ❌ No
   - **Description**: `Person responsible for the task`

   ### Field 9: Estimated Hours
   - **Name**: `estimated_hours`
   - **Type**: `number`
   - **Display Name**: `Estimated Hours`
   - **Required**: ❌ No
   - **Description**: `Estimated time to complete (in hours)`

   ### Field 10: Recurring Task
   - **Name**: `is_recurring`
   - **Type**: `boolean`
   - **Display Name**: `Recurring Task`
   - **Required**: ❌ No
   - **Default Value**: `false`
   - **Description**: `Whether this task repeats`

4. **Create the Schema**
   - Click "Create Schema" button
   - Your to-do list schema is now ready!

## Using Your To-Do List

### Adding Tasks
1. Go to **More Tools > Database > Browser**
2. Select "To-Do List (user.todos)" from the dropdown
3. Click "Add Record" to create new tasks

### Viewing Tasks
- Use the **Browser** tab to view all your tasks in a table
- Filter by status, priority, or tags
- Search across all fields

### Example Tasks to Add

**Task 1: High Priority**
- Title: "Fix database browser infinite loop"
- Status: "done"
- Priority: "high"
- Tags: "bug, urgent"

**Task 2: Feature Request**
- Title: "Add widget edit functionality"
- Description: "Allow users to edit widget notes and mark as deprecated"
- Status: "in_progress"
- Priority: "medium"
- Due Date: 2026-01-25
- Tags: "feature, widgets"

**Task 3: Documentation**
- Title: "Write API documentation"
- Status: "todo"
- Priority: "low"
- Estimated Hours: 4
- Tags: "docs, api"

## Schema Features

✅ **10 comprehensive fields** for full task management
✅ **Status tracking** (todo, in_progress, done)
✅ **Priority levels** (low, medium, high, urgent)
✅ **Due dates** and completion tracking
✅ **Tags** for organization
✅ **Time estimation** for planning
✅ **Assignment** for team collaboration
✅ **Recurring tasks** support

## Next Steps

- Create widgets that bind to this schema
- Build a kanban board widget
- Create a calendar view for due dates
- Add automation for recurring tasks
