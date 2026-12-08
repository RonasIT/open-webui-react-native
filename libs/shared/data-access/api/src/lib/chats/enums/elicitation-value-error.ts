// NOTE: The values double as the `message` of a React Hook Form error, which is how the form card
// tells the number of choices (the only error it prints under the form) from the other errors.
export enum ElicitationValueError {
  REQUIRED = 'required',
  INVALID = 'invalid',
  CHOICE_COUNT = 'choice_count',
}
