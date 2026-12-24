'use strict';

// Persian digits, amounts and Jalali dates.
const MONTHS = [
  'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
  'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند',
];

const MAX_AMOUNT_DIGITS = 12;

const toPersian = (text) => String(text).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]);

// Keeps digits only. Accepts Persian, Arabic and English digits.
const onlyDigits = (text) => text
  .replace(/[۰-۹]/g, (d) => d.charCodeAt(0) - 0x06f0)
  .replace(/[٠-٩]/g, (d) => d.charCodeAt(0) - 0x0660)
  .replace(/\D/g, '');

const formatAmount = (number) => toPersian(String(number).replace('-', '−').replace(/\B(?=(\d{3})+$)/g, '٬'));

const formatDate = (date) => toPersian(date.replaceAll('-', '/'));

const makeDate = (year, month, day) =>
  [year, String(month).padStart(2, '0'), String(day).padStart(2, '0')].join('-');

function today() {
  const parts = new Intl.DateTimeFormat('en-u-ca-persian-nu-latn', {
    year: 'numeric', month: 'numeric', day: 'numeric',
  }).formatToParts(new Date());
  const get = (type) => parseInt(parts.find((part) => part.type === type).value, 10);
  return makeDate(get('year'), get('month'), get('day'));
}

// The 33-year cycle matches the official calendar for 1343 to 1472.
const isLeapYear = (year) => [1, 5, 9, 13, 17, 22, 26, 30].includes(year % 33);

function daysInMonth(year, month) {
  if (month <= 6) return 31;
  if (month <= 11) return 30;
  return isLeapYear(year) ? 30 : 29;
}

function isValidDate(date) {
  if (typeof date !== 'string' || !/^1[34]\d\d-\d\d-\d\d$/.test(date)) return false;
  const [year, month, day] = date.split('-').map(Number);
  return month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month);
}

// Negative amounts are payments.
const isValidAmount = (amount) =>
  Number.isInteger(amount) && amount !== 0 && String(Math.abs(amount)).length <= MAX_AMOUNT_DIGITS;
