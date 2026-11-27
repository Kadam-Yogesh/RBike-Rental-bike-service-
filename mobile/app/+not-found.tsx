import { router } from 'expo-router';
import { Page, Empty } from '@/components/ui';
export default function NotFound() { return <Page title="A little off route"><Empty title="This screen doesn’t exist" body="Let’s get you back to familiar roads." action="Go home" onPress={() => router.replace('/')} /></Page>; }
