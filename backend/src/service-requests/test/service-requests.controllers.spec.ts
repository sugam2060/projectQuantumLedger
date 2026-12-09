import 'reflect-metadata';
import { RequestMethod } from '@nestjs/common';
import { METHOD_METADATA, PATH_METADATA } from '@nestjs/common/constants';
import {
  Permission,
  PlatformPermission,
  REQUIRED_PERMISSIONS_KEY,
  REQUIRED_PLATFORM_PERMISSIONS_KEY,
} from '../../authorization';
import { IS_PLATFORM_ROUTE_KEY } from '../../common/decorators/platform-route.decorator';
import { BusinessServiceRequestsController } from '../business-service-requests.controller';
import { PlatformServiceRequestsController } from '../platform-service-requests.controller';

function route(
  controller: object,
  handler: string,
): {
  method: RequestMethod;
  path: string;
  permissions: unknown;
  platform: unknown;
} {
  const fn = (controller as Record<string, object>)[handler] as object;
  return {
    method: Reflect.getMetadata(METHOD_METADATA, fn),
    path: Reflect.getMetadata(PATH_METADATA, fn),
    permissions: Reflect.getMetadata(REQUIRED_PERMISSIONS_KEY, fn),
    platform: Reflect.getMetadata(REQUIRED_PLATFORM_PERMISSIONS_KEY, fn),
  };
}

describe('service request routes', () => {
  const business = BusinessServiceRequestsController.prototype;
  const platform = PlatformServiceRequestsController.prototype;

  it.each([
    [
      'getPricing',
      RequestMethod.GET,
      ':businessId/pricing',
      Permission.REQUEST_READ,
    ],
    [
      'create',
      RequestMethod.POST,
      ':businessId/service-requests',
      Permission.REQUEST_CREATE,
    ],
    [
      'list',
      RequestMethod.GET,
      ':businessId/service-requests',
      Permission.REQUEST_READ,
    ],
    [
      'get',
      RequestMethod.GET,
      ':businessId/service-requests/:requestId',
      Permission.REQUEST_READ,
    ],
    [
      'cancel',
      RequestMethod.POST,
      ':businessId/service-requests/:requestId/cancel',
      Permission.REQUEST_CREATE,
    ],
    [
      'initiatePayment',
      RequestMethod.POST,
      ':businessId/service-requests/:requestId/payments',
      Permission.REQUEST_CREATE,
    ],
    [
      'verifyPayment',
      RequestMethod.POST,
      ':businessId/service-requests/:requestId/payments/:paymentId/verify',
      Permission.REQUEST_CREATE,
    ],
  ])(
    'business %s needs its permission',
    (handler, method, path, permission) => {
      expect(route(business, handler)).toMatchObject({
        method,
        path,
        permissions: [permission],
      });
    },
  );

  it.each([
    [
      'list',
      RequestMethod.GET,
      'service-requests',
      PlatformPermission.REQUEST_READ,
    ],
    [
      'get',
      RequestMethod.GET,
      'service-requests/:id',
      PlatformPermission.REQUEST_READ,
    ],
    [
      'provision',
      RequestMethod.POST,
      'service-requests/:id/provision',
      PlatformPermission.REQUEST_REVIEW,
    ],
    [
      'reject',
      RequestMethod.POST,
      'service-requests/:id/reject',
      PlatformPermission.REQUEST_REVIEW,
    ],
    [
      'approveRevoke',
      RequestMethod.POST,
      'service-requests/:id/approve-revoke',
      PlatformPermission.REQUEST_REVIEW,
    ],
    [
      'getPricing',
      RequestMethod.GET,
      'pricing',
      PlatformPermission.PRICING_READ,
    ],
    [
      'updatePricing',
      RequestMethod.PUT,
      'pricing',
      PlatformPermission.PRICING_MANAGE,
    ],
  ])(
    'platform %s needs its platform permission',
    (handler, method, path, permission) => {
      expect(route(platform, handler)).toMatchObject({
        method,
        path,
        platform: [permission],
      });
    },
  );

  it('keeps the platform controller platform-only', () => {
    expect(
      Reflect.getMetadata(
        IS_PLATFORM_ROUTE_KEY,
        PlatformServiceRequestsController,
      ),
    ).toBe(true);
    expect(
      Reflect.getMetadata(
        IS_PLATFORM_ROUTE_KEY,
        BusinessServiceRequestsController,
      ),
    ).toBeUndefined();
  });
});
