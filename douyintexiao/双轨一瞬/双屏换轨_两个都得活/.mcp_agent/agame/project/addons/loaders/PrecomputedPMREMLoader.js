'use strict';

var three = require('../three.js');
var runtimeGlobal = typeof GameGlobal !== 'undefined' && GameGlobal ? GameGlobal : globalThis;

var PACKET_HEADER_SIZE = 24;
var PACKET_MAGIC = 0x4D504741; // AGPM
var PACKET_VERSION = 1;
var PACKET_FORMAT_RGB9E5 = 1;

class PrecomputedPMREMLoader extends three.Loader {

	constructor( manager ) {

		super( manager );

	}

	load( url, onLoad, onProgress, onError ) {

		const sourceURL = this.manager.resolveURL( this.path + url );
		let settled = false;
		const fail = detail => {

			if ( settled ) return;
			settled = true;
			const error = new Error( 'THREE.PrecomputedPMREMLoader: Invalid asset (' + detail + ')' );
			this.manager.itemError( sourceURL );
			this.manager.itemEnd( sourceURL );
			if ( onError ) onError( error );

		};

		this.manager.itemStart( sourceURL );
                // Use the host binary/preload cache in both native and headless runtimes.
                const hasFileSystem = runtimeGlobal.tt && typeof runtimeGlobal.tt.getFileSystemManager === 'function';
                const request = hasFileSystem
                        ? {
                                open() {},
                                setRequestHeader() {},
                                send() {
                                        try {
                                                runtimeGlobal.tt.getFileSystemManager().readFile( {
                                                        filePath: sourceURL,
                                                        success: result => {
                                                                this.response = result.data;
                                                                this.status = 200;
                                                                this.onload();
                                                        },
                                                        fail: () => fail( 'file read failed' )
                                                } );
                                        } catch ( error ) {
                                                fail( 'binary filesystem unavailable' );
                                        }
                                }
                        }
                        : typeof runtimeGlobal.XMLHttpRequest === 'function'
                                ? new runtimeGlobal.XMLHttpRequest()
                                : null;
                if ( ! request ) {
                        fail( 'binary filesystem and XMLHttpRequest unavailable' );
                        return null;
                }
		request.open( 'GET', sourceURL, true );
		request.responseType = 'arraybuffer';
		request.withCredentials = this.withCredentials;
		for ( const header in this.requestHeader ) {

			request.setRequestHeader( header, this.requestHeader[ header ] );

		}
		request.onprogress = onProgress || null;
		request.onload = () => {

			if ( settled ) return;
			const status = request.status === undefined ? 200 : request.status;
			if ( ! ( status === 0 || ( status >= 200 && status < 300 ) ) ) {

				fail( 'HTTP status ' + status );
				return;

			}

			let bytes;
			try {

				const response = request.response;
				bytes = typeof ArrayBuffer.isView === 'function' && ArrayBuffer.isView( response )
					? new Uint8Array( response.buffer, response.byteOffset, response.byteLength )
					: new Uint8Array( response );

			} catch ( error ) {

				fail( 'invalid response' );
				return;

			}

			if ( bytes.byteLength < PACKET_HEADER_SIZE ) {

				fail( 'short packet' );
				return;

			}

			const view = new DataView( bytes.buffer, bytes.byteOffset, bytes.byteLength );
			const width = view.getUint32( 8, true );
			const height = view.getUint32( 12, true );
			const mapping = view.getUint32( 16, true );
			const expectedLength = PACKET_HEADER_SIZE + width * height * 4;
			if ( view.getUint32( 0, true ) !== PACKET_MAGIC ||
				view.getUint16( 4, true ) !== PACKET_VERSION ||
				view.getUint16( 6, true ) !== PACKET_FORMAT_RGB9E5 ||
				width === 0 ||
				height === 0 ||
                                view.getUint32( 20, true ) !== 0 ||
                                height < 64 || height % 4 !== 0 ||
                                ( ( height / 4 ) & ( height / 4 - 1 ) ) !== 0 ||
                                width !== 3 * Math.max( height / 4, 112 ) ||
                                width * height > 32 * 1024 * 1024 ||
				mapping !== three.CubeUVReflectionMapping ||
				expectedLength !== bytes.byteLength ) {

				fail( 'invalid packet' );
				return;

			}

			const payload = new Uint8Array( expectedLength - PACKET_HEADER_SIZE );
			payload.set( bytes.subarray( PACKET_HEADER_SIZE ) );
			const texture = new three.DataTexture(
				new Uint32Array(
					payload.buffer,
					payload.byteOffset,
					payload.byteLength / 4
				),
				width,
				height,
				three.RGBFormat,
				three.UnsignedInt5999Type,
				three.CubeUVReflectionMapping,
				three.ClampToEdgeWrapping,
				three.ClampToEdgeWrapping,
				three.LinearFilter,
				three.LinearFilter,
				1,
				three.LinearSRGBColorSpace
			);
			texture.generateMipmaps = false;
			texture.flipY = false;
			texture.needsUpdate = true;

			if ( settled ) return;
			settled = true;
			this.manager.itemEnd( sourceURL );
			if ( onLoad ) onLoad( texture );

		};
		request.onerror = () => fail( 'request error' );
		request.onabort = () => fail( 'request abort' );
                try {
                        request.send( null );
                } catch ( error ) {
                        fail( 'request send failed' );
                }
		return null;

	}

}

exports.PrecomputedPMREMLoader = PrecomputedPMREMLoader;
