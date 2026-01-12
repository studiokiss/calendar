import { describe, it, expect } from 'vitest';
import crypto from 'crypto';

// Test HMAC signature generation logic directly (same as webhook service uses)
describe('Webhook Signature', () => {
  function signPayload(payload: string, secret: string): string {
    const timestamp = Math.floor(Date.now() / 1000);
    const signaturePayload = `${timestamp}.${payload}`;
    const signature = crypto
      .createHmac('sha256', secret)
      .update(signaturePayload)
      .digest('hex');
    return `t=${timestamp},v1=${signature}`;
  }

  describe('signPayload', () => {
    it('should generate valid HMAC signature format', () => {
      const payload = JSON.stringify({ test: 'data' });
      const secret = 'test-secret-key';
      const signature = signPayload(payload, secret);

      expect(signature).toMatch(/^t=\d+,v1=[a-f0-9]{64}$/);
    });

    it('should include timestamp in signature', () => {
      const payload = JSON.stringify({ test: 'data' });
      const secret = 'test-secret-key';
      const signature = signPayload(payload, secret);

      const timestamp = signature.split(',')[0]?.split('=')[1];
      expect(timestamp).toBeDefined();
      expect(parseInt(timestamp!, 10)).toBeGreaterThan(0);
    });

    it('should produce different signatures for different payloads', () => {
      const secret = 'test-secret-key';

      const signature1 = signPayload(JSON.stringify({ data: 1 }), secret);
      const signature2 = signPayload(JSON.stringify({ data: 2 }), secret);

      // Extract v1 hash
      const hash1 = signature1.split(',')[1]?.split('=')[1];
      const hash2 = signature2.split(',')[1]?.split('=')[1];

      expect(hash1).not.toBe(hash2);
    });

    it('should produce different signatures for different secrets', () => {
      const payload = JSON.stringify({ test: 'data' });

      const signature1 = signPayload(payload, 'secret1');
      const signature2 = signPayload(payload, 'secret2');

      const hash1 = signature1.split(',')[1]?.split('=')[1];
      const hash2 = signature2.split(',')[1]?.split('=')[1];

      expect(hash1).not.toBe(hash2);
    });

    it('should handle empty payload', () => {
      const signature = signPayload('', 'secret');

      expect(signature).toMatch(/^t=\d+,v1=[a-f0-9]{64}$/);
    });

    it('should handle unicode in payload', () => {
      const payload = JSON.stringify({ name: 'Téstér émojis 🎉' });
      const signature = signPayload(payload, 'secret');

      expect(signature).toMatch(/^t=\d+,v1=[a-f0-9]{64}$/);
    });
  });
});
