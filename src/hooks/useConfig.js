import { useState } from 'react';
import { useData, usePageParams } from '@/hooks';
import { initMember } from '@/utils';
import { useBuilds } from './useBuilds';

export function useConfig() {
  return useState({
    ignoreSustain: false,
  });
}
