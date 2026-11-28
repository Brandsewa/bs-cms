export { Section, type SectionProps } from './section.js';
export { Container, type ContainerProps } from './container.js';
export { Block, type BlockProps } from './block.js';
export { Text, type TextProps, type TextSettings } from './text.js';
export {
  ImageBlock,
  type ImageBlockProps,
  defaultImageField,
} from './image-block.js';
export { ContactForm, type ContactFormProps } from './contact-form.js';
export { CollectionLoop, type CollectionLoopProps } from './collection-loop.js';
export {
  Icon,
  type IconProps,
  type IconSettings,
  defaultIconSettings,
  computeIconWrapperStyles,
  computeIconBadgeStyles,
  parseIconSize,
} from './icon.js';
export {
  LucideIcon,
  type LucideIconProps,
  toPascalCase,
  toKebabCase,
  getAllIconNames,
} from './lucide-icon.js';
export {
  IconPicker,
  type IconPickerProps,
} from './bricks-controls/icon-picker.js';
export {
  IconPickerModal,
  type IconPickerModalProps,
} from './bricks-controls/icon-picker-modal.js';
export {
  type LayoutSettings,
  type LayoutHtmlTag,
  type SpacingValue,
  defaultSectionSettings,
  defaultContainerSettings,
  defaultBlockSettings,
  computeLayoutStyles,
} from './layout-common.js';

/**
 * Every page-builder component type name, keyed exactly as serialized into
 * Puck data. This list IS the data contract: content rows referencing other
 * type names are dropped by `sanitizePuckData`.
 */
export const componentTypes = [
  'Section',
  'Container',
  'Block',
  'Text',
  'Icon',
  'ImageBlock',
  'ContactForm',
  'CollectionLoop',
] as const;

export type ComponentType = (typeof componentTypes)[number];
