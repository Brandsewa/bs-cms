import type { Config } from '@puckeditor/core';
import {
  Section,
  Container,
  Block,
  Text,
  Icon,
  ImageBlock,
  ContactForm,
  CollectionLoop,
} from './components/index.js';
import type { CreatePuckConfigOptions } from './types.js';

/**
 * Build a Puck config containing every page-builder component organized
 * cleanly into Bricks-style Layout, Basic, and Interactive categories.
 */
export function createPuckConfig(options: CreatePuckConfigOptions = {}): Config {
  const imageComponent = options.imageField
    ? {
        ...ImageBlock,
        fields: {
          ...ImageBlock.fields,
          src: options.imageField,
        },
      }
    : ImageBlock;

  return {
    categories: {
      layout: {
        title: 'Layout',
        components: ['Section', 'Container', 'Block'],
        defaultExpanded: true,
      },
      basic: {
        title: 'Basic',
        components: ['Text', 'Icon', 'ImageBlock'],
        defaultExpanded: true,
      },
      interactive: {
        title: 'Interactive',
        components: ['ContactForm', 'CollectionLoop'],
        defaultExpanded: true,
      },
    },
    components: {
      Section,
      Container,
      Block,
      Text,
      Icon,
      ImageBlock: imageComponent,
      ContactForm,
      CollectionLoop,
    },
  };
}

/** Default config with every Bricks page-builder component. */
export const puckConfig: Config = createPuckConfig();
