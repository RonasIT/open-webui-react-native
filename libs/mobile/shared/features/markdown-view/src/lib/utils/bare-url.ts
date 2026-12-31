// NOTE: Punctuation that closes a sentence or a bracket stays outside the address, otherwise the left to right isolate
// pins it to the wrong side of Arabic text. A balanced pair of parentheses belongs to the address.
const bareUrl = String.raw`(?:https?:\/\/|www\.)(?:[^\s()]|\([^\s()]*\))*(?:\([^\s()]*\)|[^\s.,;:!?'"()\[\]{}<>،؛؟])`;

const splitPattern = new RegExp(`(${bareUrl})`, 'i');

// NOTE: The addresses are at the odd positions of the result.
export const splitByBareUrls = (text: string): Array<string> => text.split(splitPattern);
