export interface FieldError {
  message: string;
}

export interface FormErrors {
  [key: string]: FieldError | null;
}

export function validateEmail(email: string): string | null {
  if (!email) return 'Email is required';
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) return 'Please enter a valid email address';
  return null;
}

export function validateDate(date: string): string | null {
  if (!date) return 'Date is required';
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (!dateRegex.test(date)) return 'Please enter a valid date (YYYY-MM-DD)';

  const parts = date.split('-').map(Number);
  const year = parts[0]!;
  const month = parts[1]!;
  const day = parts[2]!;
  const parsedDate = new Date(year, month - 1, day);

  if (parsedDate.getFullYear() !== year ||
      parsedDate.getMonth() !== month - 1 ||
      parsedDate.getDate() !== day) {
    return 'Please enter a valid date';
  }

  if (parsedDate < new Date()) {
    return 'Date cannot be in the past';
  }

  return null;
}

// For leave requests, dates can be in the past (e.g., backdated leave)
export function validateDateForLeave(date: string): string | null {
  if (!date || date.trim() === '') return 'Date is required';
  const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
  if (!dateRegex.test(date)) return 'Please enter a valid date (YYYY-MM-DD)';

  const parts = date.split('-').map(Number);
  const year = parts[0]!;
  const month = parts[1]!;
  const day = parts[2]!;

  if (isNaN(year) || isNaN(month) || isNaN(day)) {
    return 'Please enter a valid date (YYYY-MM-DD)';
  }

  const parsedDate = new Date(year, month - 1, day);

  if (parsedDate.getFullYear() !== year ||
      parsedDate.getMonth() !== month - 1 ||
      parsedDate.getDate() !== day) {
    return 'Please enter a valid date (YYYY-MM-DD)';
  }

  // Allow past dates for leave requests (no validation here)

  return null;
}

// Alias for absence and swap - also allows past dates
export const validateDateAllowingPast = validateDateForLeave;

export function validateDateRange(startDate: string, endDate: string): string | null {
  const startError = validateDate(startDate);
  if (startError) return `Start date: ${startError}`;

  const endError = validateDate(endDate);
  if (endError) return `End date: ${endError}`;

  const start = new Date(startDate);
  const end = new Date(endDate);

  if (start > end) {
    return 'Start date must be before or equal to end date';
  }

  return null;
}

export function validateRequired(value: string, fieldName: string = 'This field'): string | null {
  if (!value || value.trim() === '') return `${fieldName} is required`;
  if (value.trim().length < 2) return `${fieldName} must be at least 2 characters`;
  return null;
}

export function validateUserId(userId: string): string | null {
  if (!userId) return 'User ID is required';
  if (userId.trim().length < 3) return 'User ID must be at least 3 characters';
  return null;
}

export function validateMessage(message: string): string | null {
  if (!message || message.trim() === '') return 'Message is required';
  if (message.trim().length < 10) return 'Message must be at least 10 characters';
  return null;
}
