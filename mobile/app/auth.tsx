import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { View, Pressable } from 'react-native';
import { Controller, useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Page, Txt, Button, Field, Row, Check, Notice, useTheme } from '@/components/ui';
import { VehicleArt } from '@/components/VehicleArt';
import { api, errorMessage } from '@/services/api';
import { previewAllowed, useSession } from '@/store/session';
import { getPersona } from '@/utils/format';
const schema = z.object({ identifier: z.string(), password: z.string().min(6, 'Use at least 6 characters.'), fullname: z.string(), email: z.string(), phone: z.string(), address: z.string(), termsAccepted: z.boolean() });
type Values = z.infer<typeof schema>;
export default function Auth() {
  const params = useLocalSearchParams<{ mode?: string }>(); const [register, setRegister] = useState(params.mode === 'register'); const [error, setError] = useState(''); const [showPassword, setShowPassword] = useState(false); const c = useTheme();
  const { control, handleSubmit, watch, setValue, formState: { isSubmitting } } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { identifier: ' ', password: '', fullname: '', email: '', phone: '', address: '', termsAccepted: false } });
  const submit = handleSubmit(async values => {
    setError('');
    try {
      let user;
      if (register) {
        const result = z.object({ fullname: z.string().trim().min(2, 'Enter your full name.'), email: z.email('Enter a valid email.'), phone: z.string().regex(/^\+?[0-9]{10,15}$/, 'Enter a valid phone number.'), termsAccepted: z.literal(true, { error: 'Accept the terms to continue.' }) }).safeParse(values);
        if (!result.success) { setError(result.error.issues[0]?.message || 'Check your details.'); return; }
        user = await api.register({ fullname: values.fullname.trim(), email: values.email.trim().toLowerCase(), phone: values.phone.trim(), address: values.address.trim(), password: values.password, termsAccepted: values.termsAccepted });
      } else {
        if (values.identifier.trim().length < 3) { setError('Enter your email or phone number.'); return; }
        user = await api.login(values.identifier.trim(), values.password);
      }
      await useSession.getState().signIn(user);
      if (!register) { try { const fresh = await api.me(); await useSession.getState().signIn({ ...fresh, token: user.token }); user = { ...fresh, token: user.token }; } catch { /* Legacy backend remains usable without mobile extension. */ } }
      const persona = getPersona(user); router.replace(persona === 'admin' ? '/admin' : persona === 'owner' ? '/owner' : '/');
    } catch (error) { setError(errorMessage(error)); }
  });
  const input = (name: keyof Values, label: string, props = {}) => <Controller key={name} control={control} name={name} render={({ field, fieldState }) => <Field label={label} value={String(field.value)} onChangeText={field.onChange} onBlur={field.onBlur} error={fieldState.error?.message} {...props} />} />;
  return <Page title="Your next chapter starts here" subtitle="Rent. Ride. Share. Earn."><View style={{ backgroundColor: c.soft, borderRadius: 24, padding: 5 }}><VehicleArt /></View><View style={{ gap: 6 }}><Txt size={28} weight="display">{register ? 'Welcome to RBiKe.' : 'Good to see you again.'}</Txt><Txt color={c.muted}>{register ? 'A little more freedom is just a few details away.' : 'Sign in and make the city yours.'}</Txt></View>
    {register ? <>{input('fullname', 'Full name', { autoComplete: 'name' })}{input('email', 'Email address', { keyboardType: 'email-address', autoCapitalize: 'none' })}{input('phone', 'Mobile number', { keyboardType: 'phone-pad' })}{input('address', 'Address (optional)')}</> : input('identifier', 'Email or mobile number', { autoCapitalize: 'none', autoComplete: 'username' })}
    <View style={{ gap: 7 }}>{input('password', 'Password', { secureTextEntry: !showPassword, autoComplete: register ? 'new-password' : 'current-password' })}<Pressable accessibilityRole="button" onPress={() => setShowPassword(!showPassword)}><Txt size={11} color={c.deep}>{showPassword ? 'Hide password' : 'Show password'}</Txt></Pressable></View>
    {register ? <><Check checked={watch('termsAccepted')} onPress={() => setValue('termsAccepted', !watch('termsAccepted'))} label="I accept the terms and acknowledge the privacy policy." /><Button title="Read terms & privacy" variant="ghost" onPress={() => router.push('/feature/terms')} /></> : <Button title="Forgot password?" variant="ghost" onPress={() => router.push('/feature/forgot-password')} />}
    {error ? <Notice warning>{error}</Notice> : null}<Button title={register ? 'Create account' : 'Sign in'} icon="arrow-right" onPress={() => void submit()} busy={isSubmitting} />
    <Row style={{ justifyContent: 'center' }}><Txt size={12} color={c.muted}>{register ? 'Already part of RBiKe?' : 'New around here?'}</Txt><Pressable accessibilityRole="button" onPress={() => { setRegister(!register); setValue('identifier', register ? '' : 'new-account'); setError(''); }}><Txt size={12} weight="bold" color={c.deep}>{register ? 'Sign in' : 'Create an account'}</Txt></Pressable></Row>
    <Notice>Password sign-in uses the existing RBiKe backend. SMS OTP verification will be available once a provider is connected.</Notice>{previewAllowed && <Button title="View the design preview" variant="secondary" onPress={() => router.push('/gallery')} />}
  </Page>;
}
