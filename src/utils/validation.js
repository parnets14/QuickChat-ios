import { VALIDATION } from '../config/constants';

export const validateEmail = (email) => {
  if (!email) {
    return 'Email is required';
  }
  if (!VALIDATION.EMAIL_REGEX.test(email)) {
    return 'Please enter a valid email address';
  }
  return null;
};

export const validateMobile = (mobile) => {
  if (!mobile) {
    return 'Mobile number is required';
  }
  if (!VALIDATION.MOBILE_REGEX.test(mobile)) {
    return 'Please enter a valid 10-digit mobile number';
  }
  return null;
};

export const validatePassword = (password) => {
  if (!password) {
    return 'Password is required';
  }
  if (password.length < VALIDATION.PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${VALIDATION.PASSWORD_MIN_LENGTH} characters long`;
  }
  return null;
};

export const validateConfirmPassword = (password, confirmPassword) => {
  if (!confirmPassword) {
    return 'Please confirm your password';
  }
  if (password !== confirmPassword) {
    return 'Passwords do not match';
  }
  return null;
};

export const validateName = (name) => {
  if (!name) {
    return 'Name is required';
  }
  if (name.trim().length < 2) {
    return 'Name must be at least 2 characters long';
  }
  return null;
};

export const validateOTP = (otp) => {
  if (!otp) {
    return 'OTP is required';
  }
  if (otp.length !== VALIDATION.OTP_LENGTH) {
    return `OTP must be ${VALIDATION.OTP_LENGTH} digits`;
  }
  if (!/^\d+$/.test(otp)) {
    return 'OTP must contain only numbers';
  }
  return null;
};

export const validateRequired = (value, fieldName) => {
  if (!value || value.toString().trim() === '') {
    return `${fieldName} is required`;
  }
  return null;
};

export const validateForm = (fields) => {
  const errors = {};
  let isValid = true;

  Object.keys(fields).forEach((key) => {
    const field = fields[key];
    let error = null;

    switch (field.type) {
      case 'email':
        error = validateEmail(field.value);
        break;
      case 'mobile':
        error = validateMobile(field.value);
        break;
      case 'password':
        error = validatePassword(field.value);
        break;
      case 'confirmPassword':
        error = validateConfirmPassword(field.compareWith, field.value);
        break;
      case 'name':
        error = validateName(field.value);
        break;
      case 'otp':
        error = validateOTP(field.value);
        break;
      case 'required':
        error = validateRequired(field.value, field.label || key);
        break;
      default:
        if (field.required) {
          error = validateRequired(field.value, field.label || key);
        }
    }

    if (error) {
      errors[key] = error;
      isValid = false;
    }
  });

  return { isValid, errors };
};