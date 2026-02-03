import { Module } from '@nestjs/common';
import { DemoLocalAdapter } from './demo-local/demo-local.adapter';
import { HttpJsonRpcAdapter } from './http-jsonrpc/http-jsonrpc.adapter';
import { AdapterService } from './adapter.service';

@Module({
  providers: [DemoLocalAdapter, HttpJsonRpcAdapter, AdapterService],
  exports: [AdapterService],
})
export class AdaptersModule {}
