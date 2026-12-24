'use strict';

const $ = (id) => document.getElementById(id);

let records = [];
let editingId = null;
let keepDraft = false; // A new record was closed by Back, a tap outside or a swipe.

/* ---------- List and total ---------- */

async function refresh() {
  records = await db.all();
  records.sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);

  $('rows').replaceChildren(...records.map((record) => {
    const row = document.createElement('tr');
    row.dataset.id = record.id;
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = record.description;
    row.insertCell().textContent = formatDate(record.date);
    row.insertCell().append(button);
    if (record.amount < 0) {
      row.className = 'payment';
      const tag = document.createElement('small');
      tag.textContent = ' (پرداخت)';
      button.append(tag);
    }
    row.insertCell().textContent = formatAmount(record.amount);
    return row;
  }));

  const total = records.reduce((sum, record) => sum + record.amount, 0);
  $('total-label').textContent = total < 0 ? 'بیشتر از بدهی پرداخت کرده‌اید' : 'جمع کل بدهی';
  $('total').textContent = formatAmount(Math.abs(total));
  $('table').hidden = records.length === 0;
  $('empty').hidden = records.length > 0;
}

let toastTimer;
function toast(message) {
  $('toast').textContent = message;
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), 3000);
}

function ask(question, yesLabel) {
  const dialog = $('ask-dialog');
  $('ask-text').textContent = question;
  $('ask-yes').textContent = yesLabel;
  dialog.returnValue = '';
  sheets.open(dialog);
  return new Promise((resolve) => {
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'yes'), { once: true });
  });
}

/* ---------- Add and edit form ---------- */

function fillSelect(select, options, value) {
  select.replaceChildren(...options.map(([key, label]) => new Option(label, key)));
  select.value = value;
}

const range = (from, to) => Array.from({ length: to - from + 1 }, (_, i) => from + i);

function fillDays(selected) {
  const count = daysInMonth(Number($('year').value), Number($('month').value));
  fillSelect($('day'), range(1, count).map((day) => [day, toPersian(day)]), Math.min(selected, count));
}

function setDate(date) {
  const [year, month, day] = date.split('-').map(Number);
  const thisYear = Number(today().slice(0, 4));
  const years = range(Math.min(year, thisYear - 5), Math.max(year, thisYear + 1)).reverse();
  fillSelect($('year'), years.map((y) => [y, toPersian(y)]), year);
  fillSelect($('month'), MONTHS.map((name, i) => [i + 1, name]), month);
  fillDays(day);
}

function openForm(record) {
  editingId = record?.id ?? null;
  $('form-title').textContent = record ? 'ویرایش' : 'ثبت جدید';
  $('delete-button').hidden = !record;
  $('form-error').textContent = '';
  if (record || !keepDraft) {
    $(record?.amount < 0 ? 'kind-payment' : 'kind-debt').checked = true;
    $('description').value = record?.description ?? '';
    $('amount').value = record ? formatAmount(Math.abs(record.amount)) : '';
    setDate(record?.date ?? today());
  }
  keepDraft = false;
  $('form-dialog').returnValue = '';
  sheets.open($('form-dialog'));
  // For a new record, open the keyboard right away.
  if (record) $('form-title').focus(); else $('description').focus();
}

// Adds separators while typing and keeps the cursor after the same digit.
function formatAmountInput() {
  const input = $('amount');
  const digits = onlyDigits(input.value).replace(/^0+/, '').slice(0, MAX_AMOUNT_DIGITS);
  let after = onlyDigits(input.value.slice(input.selectionEnd)).length;
  input.value = formatAmount(digits);
  let caret = input.value.length;
  while (after > 0 && caret > 0) {
    caret -= 1;
    if (input.value[caret] !== '٬') after -= 1;
  }
  input.setSelectionRange(caret, caret);
}

function formError(message, field) {
  $('form-error').textContent = message;
  field?.focus();
}

let saving = false;
async function saveForm(event) {
  event.preventDefault();
  if (saving) return;

  const description = $('description').value.trim();
  const amount = Number(onlyDigits($('amount').value));
  if (!description) return formError('شرح را بنویسید.', $('description'));
  if (!isValidAmount(amount)) return formError('مبلغ را وارد کنید.', $('amount'));

  const record = {
    date: makeDate($('year').value, $('month').value, $('day').value),
    description,
    amount: $('kind-payment').checked ? -amount : amount,
  };
  if (editingId !== null) record.id = editingId;

  saving = true;
  try {
    await db.save(record);
    $('form-dialog').close('done');
    await refresh();
    toast('ذخیره شد');
    // Ask the browser not to clear the data when storage is low.
    navigator.storage?.persist?.().catch(() => {});
  } catch (error) {
    console.error(error);
    formError('ذخیره نشد. دوباره تلاش کنید.');
  } finally {
    saving = false;
  }
}

async function deleteRecord() {
  if (!await ask(`«${$('description').value.trim()}» حذف شود؟`, 'حذف')) return;
  try {
    await db.remove(editingId);
    $('form-dialog').close('done');
    await refresh();
    toast('حذف شد');
  } catch (error) {
    console.error(error);
    formError('حذف نشد. دوباره تلاش کنید.');
  }
}

/* ---------- Backup ---------- */

async function exportBackup() {
  $('menu-dialog').close();
  try {
    const saved = await db.all(); // In the order they were entered.
    const backup = {
      app: 'ghestak',
      version: 1,
      exportedAt: new Date().toISOString(),
      records: saved.map(({ date, description, amount }) => ({ date, description, amount })),
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `ghestak-backup-${today()}.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60000);
    toast('فایل پشتیبان ساخته شد');
  } catch (error) {
    console.error(error);
    toast('فایل پشتیبان ساخته نشد');
  }
}

// Returns clean records, or throws if anything in the file is wrong.
function parseBackup(text) {
  const backup = JSON.parse(text);
  if (backup?.app !== 'ghestak' || backup.version !== 1 || !Array.isArray(backup.records)) {
    throw new Error('Not a Ghestak backup');
  }
  return backup.records.map((record) => {
    const description = typeof record?.description === 'string' ? record.description.trim() : '';
    if (!description || description.length > 100 || !isValidDate(record.date) || !isValidAmount(record.amount)) {
      throw new Error('Invalid record');
    }
    return { date: record.date, description, amount: record.amount };
  });
}

async function importBackup() {
  const file = $('import-file').files[0];
  $('import-file').value = ''; // Lets the same file be chosen again.
  if (!file) return;
  $('menu-dialog').close();

  let imported;
  try {
    imported = parseBackup(await file.text());
  } catch (error) {
    console.warn(error);
    toast('این فایل پشتیبان قسطک نیست یا خراب است');
    return;
  }

  const question = `${toPersian(imported.length)} مورد از فایل جایگزین ${toPersian(records.length)} مورد فعلی شود؟ موارد فعلی پاک می‌شوند.`;
  if (!await ask(question, 'جایگزین کن')) return;

  try {
    await db.replaceAll(imported);
    await refresh();
    toast('بازیابی انجام شد');
  } catch (error) {
    console.error(error);
    toast('بازیابی نشد. اطلاعات قبلی باقی است.');
  }
}

/* ---------- Events ---------- */

$('add-button').addEventListener('click', () => openForm());
$('rows').addEventListener('click', (event) => {
  const id = Number(event.target.closest('tr')?.dataset.id);
  const record = records.find((item) => item.id === id);
  if (record) openForm(record);
});

$('form').addEventListener('submit', saveForm);
$('cancel-button').addEventListener('click', () => $('form-dialog').close('done'));
$('form-dialog').addEventListener('close', () => {
  const typed = $('description').value.trim() || $('amount').value;
  keepDraft = editingId === null && $('form-dialog').returnValue !== 'done' && Boolean(typed);
});
$('delete-button').addEventListener('click', deleteRecord);
$('amount').addEventListener('input', formatAmountInput);
$('month').addEventListener('change', () => fillDays(Number($('day').value)));
$('year').addEventListener('change', () => fillDays(Number($('day').value)));
// "Next" on the keyboard moves to the amount instead of submitting.
$('description').addEventListener('keydown', (event) => {
  if (event.key === 'Enter' && !event.isComposing) {
    event.preventDefault();
    $('amount').focus();
  }
});

$('menu-button').addEventListener('click', () => sheets.open($('menu-dialog')));
$('menu-close').addEventListener('click', () => $('menu-dialog').close());
$('export-button').addEventListener('click', exportBackup);
$('import-button').addEventListener('click', () => $('import-file').click());
$('import-file').addEventListener('change', importBackup);

$('ask-no').addEventListener('click', () => $('ask-dialog').close('no'));
$('ask-yes').addEventListener('click', () => $('ask-dialog').close('yes'));

/* ---------- Start ---------- */

refresh().catch((error) => {
  console.error(error);
  $('empty').textContent = 'اطلاعات باز نشد. برنامه را ببندید و دوباره باز کنید.';
  $('empty').hidden = false;
});

if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').catch(console.error);
}
