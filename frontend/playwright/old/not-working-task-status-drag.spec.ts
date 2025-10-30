import { test, expect, Page } from '@playwright/test';
import { AUTH_PATHS } from '../tests/fixtures/auth-paths';

/**
 * Playwright E2E: Task Board Drag and Drop Test
 * - Creates a task with full details
 * - Tests dragging task across board columns: To-Do → In Progress → Done → Blocked
 * - Deletes the task at the end
 */

test.describe('Playwright E2E: Task Board - Drag and Drop', () => {
  test.use({
    storageState: AUTH_PATHS.manager,
  });

  // Use a unique timestamp to avoid conflicts
  const timestamp = Date.now();
  const TASK_TITLE = `Playwright E2E Drag Task ${timestamp}`;
  const TASK_DESCRIPTION = 'Playwright E2E: Test task for board drag and drop functionality';
  const PROJECT_NAME = 'Personal Tasks';
  const TASK_DUE_DATE = '2025-11-15';
  const TASK_TAGS = 'playwright, e2e, drag-test';

  // ==========================================
  // HELPER FUNCTIONS
  // ==========================================

  async function navigateToBoard(page: Page) {
    console.log('   → Navigating to task board');
    await page.goto('/board');
    await page.waitForLoadState('domcontentloaded');
    console.log('   ✓ Navigated to /board');
  }

  async function createTask(page: Page, title: string, description: string): Promise<string> {
    console.log(`\n   → Opening create task dialog`);

    const addButton = page.getByRole('button', { name: '＋' });
    await addButton.waitFor({ state: 'visible' });
    await addButton.click();
    console.log('   ✓ Clicked "+ New" button');

    await page.waitForTimeout(500); // Brief wait for modal to appear

    console.log(`   → Filling task form`);

    // Fill title
    await page.getByRole('textbox', { name: 'Title' }).fill(title);
    console.log('   ✓ Filled task title');

    // Fill description
    await page.getByRole('textbox', { name: 'Description' }).fill(description);
    console.log('   ✓ Filled task description');

    // Select project
    await page
      .getByRole('combobox')
      .filter({ hasText: 'Select project' })
      .click();
    await page.getByRole('option', { name: PROJECT_NAME }).click();
    console.log(`   ✓ Selected project: ${PROJECT_NAME}`);

    console.log(`   → Setting due date`);

    // Set due date
    await page.getByRole('textbox', { name: 'Due Date' }).fill(TASK_DUE_DATE);
    console.log(`   ✓ Set due date to: ${TASK_DUE_DATE}`);

    console.log(`   → Adding tags`);

    // Add tags
    await page.getByRole('textbox', { name: 'Tags (comma-separated)' }).fill(TASK_TAGS);
    console.log(`   ✓ Added tags: ${TASK_TAGS}`);

    console.log(`   → Submitting task creation`);

    // Create the task
    const createButton = page.getByRole('button', { name: 'Create Task' });
    await createButton.waitFor({ state: 'visible' });
    await expect(createButton).toBeEnabled({ timeout: 2000 });
    await createButton.click();
    console.log('   ✓ Clicked "Create Task"');

    // Wait for modal to close
    await page.getByRole('dialog').waitFor({ state: 'hidden', timeout: 5000 });
    console.log('   ✓ Dialog closed');

    // Verify task is visible by title
    await expect(page.getByText(title)).toBeVisible({ timeout: 3000 });
    console.log('   ✅ Task created successfully!');

    // Extract the task ID from the data-rbd-draggable-id attribute (hello-pangea/dnd uses rbd, not rfd)
    const taskElement = page.locator(`div[data-rbd-draggable-id]`).filter({ hasText: title }).first();
    const taskId = await taskElement.getAttribute('data-rbd-draggable-id');
    console.log(`   ✓ Task ID: ${taskId}`);

    return taskId || '';
  }

  async function dragTaskToColumn(page: Page, taskId: string, targetColumn: 'In Progress' | 'Done' | 'Blocked' | 'To-Do') {
    console.log(`\n   → Dragging task (${taskId}) to "${targetColumn}" column`);
    
    // Find the task card by looking for a div with data-rbd-draggable-id matching taskId
    // The draggable wrapper div is where dragProvided.draggableProps is applied
    const sourceWrapper = page.locator(`div[data-rbd-draggable-id="${taskId}"]`).first();
    
    // Verify source exists
    await expect(sourceWrapper).toBeVisible({ timeout: 3000 });
    console.log(`   ✓ Located source task element`);

    // Find the target column drop zone by its header text
    // The Droppable uses data-rbd-droppable-id with values like "to_do", "in_progress", "done", "blocked"
    const columnIdMap: Record<string, string> = {
      'To-Do': 'to_do',
      'In Progress': 'in_progress',
      'Done': 'done',
      'Blocked': 'blocked'
    };
    
    const targetDroppableId = columnIdMap[targetColumn];
    const targetDropZone = page.locator(`div[data-rbd-droppable-id="${targetDroppableId}"]`).first();
    
    // Verify target zone exists and is visible
    await expect(targetDropZone).toBeVisible({ timeout: 3000 });
    console.log(`   ✓ Found target column: "${targetColumn}" (${targetDroppableId})`);

    // Get bounding boxes
    const sourceBoundingBox = await sourceWrapper.boundingBox();
    const targetBoundingBox = await targetDropZone.boundingBox();
    
    if (!sourceBoundingBox || !targetBoundingBox) {
      throw new Error('Could not get bounding boxes for drag elements');
    }

    // Calculate center points
    const sourceX = sourceBoundingBox.x + sourceBoundingBox.width / 2;
    const sourceY = sourceBoundingBox.y + sourceBoundingBox.height / 2;
    const targetX = targetBoundingBox.x + targetBoundingBox.width / 2;
    const targetY = targetBoundingBox.y + targetBoundingBox.height / 2 + 50; // Offset into droppable zone
    
    console.log(`   → Performing drag with pointer events...`);
    console.log(`     From: (${sourceX}, ${sourceY}) To: (${targetX}, ${targetY})`);
    
    // Perform drag using pointer events (which @hello-pangea/dnd listens to)
    await page.mouse.move(sourceX, sourceY);
    await page.waitForTimeout(100);
    
    // Dispatch pointerdown event
    await sourceWrapper.dispatchEvent('pointerdown', {
      pointerId: 1,
      pointerType: 'mouse',
      isPrimary: true,
      clientX: sourceX,
      clientY: sourceY,
      buttons: 1
    });
    console.log('   ✓ Pointer down');
    await page.waitForTimeout(200);
    
    // Move pointer in steps for smooth drag
    const steps = 10;
    for (let i = 0; i <= steps; i++) {
      const currentX = sourceX + ((targetX - sourceX) * i) / steps;
      const currentY = sourceY + ((targetY - sourceY) * i) / steps;
      
      await page.mouse.move(currentX, currentY);
      await sourceWrapper.dispatchEvent('pointermove', {
        pointerId: 1,
        pointerType: 'mouse',
        isPrimary: true,
        clientX: currentX,
        clientY: currentY,
        buttons: 1
      });
      await page.waitForTimeout(50);
    }
    console.log('   ✓ Pointer moved');
    
    // Dispatch pointerup over target
    await targetDropZone.dispatchEvent('pointerup', {
      pointerId: 1,
      pointerType: 'mouse',
      isPrimary: true,
      clientX: targetX,
      clientY: targetY
    });
    console.log('   ✓ Pointer up');
    
    // Wait for animation and state update
    await page.waitForTimeout(1500);
    
    // Verify task is now in the target column by checking if it exists in target droppable
    const taskInTargetColumn = page.locator(
      `div[data-rbd-droppable-id="${targetDroppableId}"] div[data-rbd-draggable-id="${taskId}"]`
    );
    await expect(taskInTargetColumn).toBeVisible({ timeout: 3000 });
    
    console.log(`   ✅ Task successfully moved to "${targetColumn}" column!`);
  }

  async function deleteTask(page: Page, taskTitle: string) {
    console.log(`\n   → Clicking delete button for task: "${taskTitle}"`);

    // Find the task card by title and click its Delete button using Playwright best practices
    // Filter to get the specific task, then find the Delete button within that task
    await page
      .getByRole('button')
      .filter({ hasText: taskTitle })
      .getByRole('button', { name: 'Delete', exact: true })
      .click();
    console.log('   ✓ Clicked delete button');

    // Wait for confirmation dialog if present
    const confirmButton = page.getByRole('button', { name: 'Yes, Delete' });
    if (await confirmButton.isVisible({ timeout: 2000 }).catch(() => false)) {
      await confirmButton.click();
      console.log('   ✓ Confirmed deletion');
    }

    // Verify task is deleted - text should not be found
    await expect(page.getByText(taskTitle)).toHaveCount(0, { timeout: 3000 });
    console.log('   ✅ Task deleted successfully!');
  }

  // ==========================================
  // MAIN TEST
  // ==========================================

  test('Create task, drag across board columns, and delete', async ({ page, browserName }) => {
    // Skip if not chromium
    test.skip(browserName !== 'chromium', 'This test only runs on Chromium');

    console.log(`\n🚀 Starting task board drag and drop test\n`);

    // STEP 1: Navigate to board
    console.log('📍 STEP 1: Navigate to Task Board');
    await navigateToBoard(page);

    // STEP 2: Create task
    console.log(`\n📝 STEP 2: Create Task`);
    console.log(`   Task: "${TASK_TITLE}"`);
    const taskId = await createTask(page, TASK_TITLE, TASK_DESCRIPTION);

    // STEP 3: Drag task to In Progress
    console.log(`\n➡️  STEP 3: Drag Task to In Progress`);
    await dragTaskToColumn(page, taskId, 'In Progress');

    // STEP 4: Drag task to Done
    console.log(`\n➡️  STEP 4: Drag Task to Done`);
    await dragTaskToColumn(page, taskId, 'Done');

    // STEP 5: Drag task to Blocked
    console.log(`\n➡️  STEP 5: Drag Task to Blocked`);
    await dragTaskToColumn(page, taskId, 'Blocked');

    // STEP 6: Drag task back to To-Do
    console.log(`\n➡️  STEP 6: Drag Task back to To-Do`);
    await dragTaskToColumn(page, taskId, 'To-Do');

    // STEP 7: Clean up - Delete task
    console.log(`\n🧹 STEP 7: Clean Up - Delete Task`);
    await deleteTask(page, TASK_TITLE);

    console.log('\n🎉 Task board test completed!\n');
  });
});
