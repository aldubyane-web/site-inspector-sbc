import React from 'react';
import { SiteLogo, SiteLogoProps } from './SiteLogo';

export interface IcadLogoProps extends SiteLogoProps {}

/**
 * Official Engineering Site Monitor Logo Component (مراقب الموقع الهندسي)
 * Certified Brand Identity by Civil Engineer Ahmed Hulaiel Al-Dubyane
 */
export const IcadLogo: React.FC<IcadLogoProps> = (props) => {
  return <SiteLogo {...props} />;
};

export { SiteLogo };


