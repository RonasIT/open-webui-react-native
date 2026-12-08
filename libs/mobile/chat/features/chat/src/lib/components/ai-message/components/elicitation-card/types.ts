import { Control } from 'react-hook-form';
import {
  ElicitationField,
  ElicitationFieldKind,
  ElicitationValue,
  PendingElicitation,
} from '@open-webui-react-native/shared/data-access/api';

// NOTE: The values go in an array indexed like the fields: a property name with a dot would be read
// by React Hook Form as a path into a nested object.
export interface ElicitationFormValues {
  values: Array<ElicitationValue | undefined>;
}

export interface ElicitationCardContentProps {
  elicitation: PendingElicitation;
}

export interface ElicitationFieldProps<TKind extends ElicitationFieldKind = ElicitationFieldKind> {
  field: Extract<ElicitationField, { kind: TKind }>;
  name: `values.${number}`;
  control: Control<ElicitationFormValues>;
}
