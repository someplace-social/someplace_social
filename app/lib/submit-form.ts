export type FormStatus = {
  success: boolean;
  message: string;
};

export async function submitForm({
  formType,
  message,
  hp,
  successMessage,
  fallbackError,
}: {
  formType: string;
  message: string;
  hp: string;
  successMessage: string;
  fallbackError: string;
}): Promise<FormStatus> {
  try {
    const response = await fetch('/api/send-form', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ formType, message, hp }),
    });
    const result = await response.json();
    if (result.success) {
      return { success: true, message: successMessage };
    }
    return {
      success: false,
      message: result.message || fallbackError,
    };
  } catch {
    return {
      success: false,
      message: 'A connection error occurred. Please try again.',
    };
  }
}