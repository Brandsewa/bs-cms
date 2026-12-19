import type { Config } from '@puckeditor/core';
import {
  Section,
  Container,
  Block,
  Heading,
  Text,
  RichText,
  Button,
  Icon,
  ImageBlock,
  Video,
  Divider,
  Spacer,
  Accordion,
  Tabs,
  NavMenu,
  ContactForm,
  CollectionLoop,
  CustomHtml,
  DynamicField,
  Logo,
  IconBoxes,
  IconList,
  HeroSlider,
  Slider,
  ImageGallery,
  Testimonials,
  ShareButton,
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

  const heroSliderSlides = HeroSlider.fields?.slides;
  const heroSliderComponent =
    options.imageField && heroSliderSlides?.type === 'array'
      ? {
          ...HeroSlider,
          fields: {
            ...HeroSlider.fields,
            slides: {
              ...heroSliderSlides,
              arrayFields: {
                ...heroSliderSlides.arrayFields,
                image: { ...options.imageField, label: 'Background image' },
              },
            },
          },
        }
      : HeroSlider;

  const sliderSlides = Slider.fields?.slides;
  const sliderComponent =
    options.imageField && sliderSlides?.type === 'array'
      ? {
          ...Slider,
          fields: {
            ...Slider.fields,
            slides: {
              ...sliderSlides,
              arrayFields: {
                ...sliderSlides.arrayFields,
                image: { ...options.imageField, label: 'Slide image' },
              },
            },
          },
        }
      : Slider;

  return {
    categories: {
      layout: {
        title: 'Layout',
        components: ['Section', 'Container', 'Block'],
        defaultExpanded: true,
      },
      basic: {
        title: 'Basic',
        components: ['Heading', 'Text', 'RichText', 'Button', 'Icon', 'ImageBlock', 'Logo', 'IconBoxes', 'IconList', 'Video', 'Divider', 'Spacer'],
        defaultExpanded: true,
      },
      interactive: {
        title: 'Interactive',
        components: ['Accordion', 'Tabs', 'HeroSlider', 'Slider', 'ImageGallery', 'Testimonials', 'ShareButton', 'NavMenu', 'ContactForm', 'CollectionLoop', 'CustomHtml', 'DynamicField'],
        defaultExpanded: true,
      },
    },
    components: {
      Section,
      Container,
      Block,
      Heading,
      Text,
      RichText,
      Button,
      Icon,
      ImageBlock: imageComponent,
      Logo,
      IconBoxes,
      IconList,
      Video,
      Divider,
      Spacer,
      Accordion,
      Tabs,
      HeroSlider: heroSliderComponent,
      Slider: sliderComponent,
      ImageGallery,
      Testimonials,
      ShareButton,
      NavMenu,
      ContactForm,
      CollectionLoop,
      CustomHtml,
      DynamicField,
    },
  };
}

/** Default config with every Bricks page-builder component. */
export const puckConfig: Config = createPuckConfig();
