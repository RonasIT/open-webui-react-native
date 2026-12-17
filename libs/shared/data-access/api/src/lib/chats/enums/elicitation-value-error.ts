// NOTE: The values are the `message` of a React Hook Form error: the caption under a field reads it.
export enum ElicitationValueError {
  REQUIRED = 'required',
  TOO_SHORT = 'too_short',
  INVALID_EMAIL = 'invalid_email',
  INVALID_DATE = 'invalid_date',
  BELOW_MINIMUM = 'below_minimum',
  ABOVE_MAXIMUM = 'above_maximum',
  NOT_A_NUMBER = 'not_a_number',
  NOT_A_WHOLE_NUMBER = 'not_a_whole_number',
  TOO_FEW_CHOICES = 'too_few_choices',
  TOO_MANY_CHOICES = 'too_many_choices',
}
