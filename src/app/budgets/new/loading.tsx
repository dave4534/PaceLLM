import {EditorSkeleton} from '@/components/editor/EditorSkeleton';

// Shows at once when Add budget or Duplicate is clicked, until the form is ready.
export default function Loading() {
  return <EditorSkeleton label="Opening the new budget form" />;
}
