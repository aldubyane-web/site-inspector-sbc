import { StructuralElementType } from '../types';
import demoConcreteHoneycomb from '../assets/images/demo_concrete_honeycomb_1797592002436.jpg';
import demoRebarStirrups from '../assets/images/demo_rebar_stirrups_1797592002440.jpg';
import demoRectifiedConcrete from '../assets/images/demo_rectified_concrete_1797592002038.jpg';
import demoStructuralBlueprint from '../assets/images/demo_structural_blueprint_1797592004181.jpg';
import demoWaterproofingFoundation from '../assets/images/demo_waterproofing_foundation_1797592002419.jpg';
import heroArchitecturalSite from '../assets/images/architectural_hero_bg_1788419004438.jpg';

export const DEMO_IMAGES = {
  concreteHoneycomb: demoConcreteHoneycomb,
  rebarStirrups: demoRebarStirrups,
  rectifiedConcrete: demoRectifiedConcrete,
  structuralBlueprint: demoStructuralBlueprint,
  waterproofingFoundation: demoWaterproofingFoundation,
  heroSite: heroArchitecturalSite,
};

export interface DemoSitePhotoPreset {
  id: string;
  labelAr: string;
  labelEn: string;
  elementType: StructuralElementType;
  url: string;
}

export const DEMO_SITE_PHOTOS: DemoSitePhotoPreset[] = [
  {
    id: 'demo-photo-honeycomb',
    labelAr: 'تعشيش وانكشاف حديد عمود',
    labelEn: 'Column Concrete Honeycombing',
    elementType: 'columns',
    url: demoConcreteHoneycomb,
  },
  {
    id: 'demo-photo-rebar',
    labelAr: 'تسليح وتكثيف كانات عمود',
    labelEn: 'Column Rebar & Stirrups',
    elementType: 'columns',
    url: demoRebarStirrups,
  },
  {
    id: 'demo-photo-waterproofing',
    labelAr: 'عزل مائي للأساسات والميدات',
    labelEn: 'Foundation Waterproofing',
    elementType: 'footings',
    url: demoWaterproofingFoundation,
  },
  {
    id: 'demo-photo-rectified',
    labelAr: 'عمود معالج ومستوفى للمواصفات',
    labelEn: 'Rectified Concrete Surface',
    elementType: 'columns',
    url: demoRectifiedConcrete,
  },
  {
    id: 'demo-photo-blueprint',
    labelAr: 'مخطط إنشائي معتمد (S-04)',
    labelEn: 'Structural Blueprint Sheet',
    elementType: 'general',
    url: demoStructuralBlueprint,
  },
];
