import { useState } from 'react';
import { router, useLocalSearchParams } from 'expo-router';
import { View, Pressable } from 'react-native';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Page, Txt, Button, Field, Row, Check, Notice, Icon, useTheme, Card, SplitPane } from '@/components/ui';
import { RoleWelcome, type Portal } from '@/components/RoleWelcome';
import { api, errorMessage } from '@/services/api';
import { useSession } from '@/store/session';
import { getPersona } from '@/utils/format';

const schema = z.object({
  identifier: z.string(),
  password: z.string().min(6, 'Use at least 6 characters.').max(128),
  fullname: z.string(),
  email: z.string(),
  phone: z.string(),
  address: z.string(),
  termsAccepted: z.boolean(),
});
type Values = z.infer<typeof schema>;
const names = { user: 'User', owner: 'Bike Owner', admin: 'Admin' };

export default function Auth() {
  const params = useLocalSearchParams<{ mode?: string; role?: string }>();
  const initialPortal = params.role === 'user' || params.role === 'owner' || params.role === 'admin' ? params.role : null;
  const [portal, setPortal] = useState<Portal | null>(initialPortal);
  const [register, setRegister] = useState(initialPortal !== 'admin' && params.mode === 'register');
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const c = useTheme();
  const { control, handleSubmit, setValue, formState: { isSubmitting } } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { identifier: '', password: '', fullname: '', email: '', phone: '', address: '', termsAccepted: false },
  });
  const termsAccepted = useWatch({ control, name: 'termsAccepted' });

  const choose = (value: Portal) => {
    setPortal(value);
    setRegister(value !== 'admin');
    setError('');
    setSuccess('');
    setValue('termsAccepted', false);
    setValue('password', '');
    setShowPassword(false);
  };

  const submit = handleSubmit(async values => {
    if (!portal) return;
    setError('');
    setSuccess('');
    try {
      if (register && portal !== 'admin') {
        const result = z.object({
          fullname: z.string().trim().min(2, 'Enter your full name.'),
          email: z.email('Enter a valid email.'),
          phone: z.string().regex(/^\+?[0-9]{10,15}$/, 'Enter a valid phone number.'),
          termsAccepted: z.literal(true, { error: 'Accept the terms to continue.' }),
        }).safeParse({ ...values, email: values.email.trim(), phone: values.phone.trim() });
        if (!result.success) {
          setError(result.error.issues[0]?.message || 'Check your details.');
          return;
        }
        await api.register({
          fullname: values.fullname.trim(),
          email: values.email.trim().toLowerCase(),
          phone: values.phone.trim(),
          address: values.address.trim(),
          password: values.password,
          termsAccepted: true,
          accountType: portal,
        });
        setValue('identifier', values.email.trim().toLowerCase());
        setValue('password', '');
        setValue('termsAccepted', false);
        setShowPassword(false);
        setRegister(false);
        setSuccess(
          portal === 'owner'
            ? 'Owner account created. Sign in to complete your owner application for admin approval.'
            : 'Account created. Sign in to book your first ride.'
        );
        return;
      }
      if (values.identifier.trim().length < 3) {
        setError('Enter your email or phone number.');
        return;
      }
      let user = await api.login(values.identifier.trim(), values.password, portal);
      await useSession.getState().signIn(user);
      try {
        const fresh = await api.me();
        user = { ...user, ...fresh };
        await useSession.getState().signIn(user);
      } catch {
        /* The login response also contains the account type. */
      }
      const persona = getPersona(user);
      router.replace(persona === 'admin' ? '/admin' : persona === 'owner' || user.accountType === 'owner' || user.ownerStatus === 'pending' ? '/owner' : '/');
    } catch (error) {
      setError(errorMessage(error));
    }
  });

  const input = (name: keyof Values, label: string, props = {}) => (
    <Controller
      key={name}
      control={control}
      name={name}
      render={({ field, fieldState }) => (
        <Field
          label={label}
          value={String(field.value)}
          onChangeText={field.onChange}
          onBlur={field.onBlur}
          error={fieldState.error?.message}
          {...props}
        />
      )}
    />
  );

  if (!portal) return <Page title="Welcome to RBiKe"><RoleWelcome onChoose={choose} /></Page>;

  const portalIntro = (
    <View style={{ padding: 24, borderRadius: 24, backgroundColor: c.soft, gap: 12 }}>
      <Icon name={portal === 'user' ? 'navigation' : portal === 'owner' ? 'key' : 'shield'} size={32} color={c.primary} />
      <Txt size={28} weight="display">
        {portal === 'user' ? 'Your next ride starts here.' : portal === 'owner' ? 'Put your bike to work.' : 'Keep the community moving.'}
      </Txt>
      <Txt color={c.muted}>
        {portal === 'user'
          ? 'Book bikes and shared rides. Keep every journey in one place.'
          : portal === 'owner'
            ? 'Manage bikes, availability and rental bookings in your dedicated workspace.'
            : 'Sign in with your assigned administrator account to manage the platform.'}
      </Txt>
    </View>
  );

  const authForm = (
    <Card style={{ gap: 16 }}>
      <Txt size={23} weight="bold">{register ? 'Create your account' : 'Welcome back'}</Txt>
      {register ? (
        <>
          {input('fullname', 'Full name', { autoComplete: 'name' })}
          {input('email', 'Email address', { keyboardType: 'email-address', autoCapitalize: 'none' })}
          {input('phone', 'Mobile number', { keyboardType: 'phone-pad' })}
          {input('address', 'Address (optional)')}
        </>
      ) : (
        input('identifier', 'Email or mobile number', { autoCapitalize: 'none', autoComplete: 'username' })
      )}
      <View style={{ gap: 7 }}>
        {input('password', 'Password', { secureTextEntry: !showPassword, autoComplete: register ? 'new-password' : 'current-password' })}
        <Pressable accessibilityRole="button" onPress={() => setShowPassword(!showPassword)}>
          <Txt size={12} color={c.primary}>{showPassword ? 'Hide password' : 'Show password'}</Txt>
        </Pressable>
      </View>
      {register && (
        <>
          <Check checked={termsAccepted} onPress={() => setValue('termsAccepted', !termsAccepted)} label="I accept the terms and acknowledge the privacy policy." />
          <Button title="Read terms & privacy" variant="ghost" onPress={() => router.push('/feature/terms')} />
          {portal === 'owner' && <Notice>After login, complete your owner application. Admin approval is required before adding bikes.</Notice>}
        </>
      )}
      {error ? <Notice warning>{error}</Notice> : null}
      {success ? <Notice>{success}</Notice> : null}
      <Button title={register ? 'Create account' : `Sign in as ${names[portal]}`} icon="arrow-right" onPress={() => void submit()} busy={isSubmitting} />
      {portal !== 'admin' && (
        <Row style={{ justifyContent: 'center' }}>
          <Txt size={12} color={c.muted}>{register ? 'Already registered?' : 'New to RBiKe?'}</Txt>
          <Pressable accessibilityRole="button" disabled={isSubmitting} onPress={() => { setRegister(!register); setError(''); setSuccess(''); }}>
            <Txt size={12} weight="bold" color={c.primary}>{register ? 'Sign in' : 'Create an account'}</Txt>
          </Pressable>
        </Row>
      )}
      <Button title="Choose a different portal" variant="ghost" disabled={isSubmitting} onPress={() => { setPortal(null); setValue('password', ''); }} />
    </Card>
  );

  return (
    <Page title={`${names[portal]} portal`} subtitle={portal === 'user' ? 'Find. Book. Ride.' : portal === 'owner' ? 'List. Manage. Grow.' : 'Review. Approve. Manage.'}>
      <SplitPane left={portalIntro} right={authForm} leftFlex={0.95} rightFlex={1.25} minBreakpoint="expanded" />
    </Page>
  );
}
