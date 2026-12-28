"""Generate browser HDF5 metadata using h5py. No Python dependency at runtime."""
import base64
import io
import json
import struct
from pathlib import Path

import h5py
import numpy as np


def object_messages(data, address):
    version, count = struct.unpack_from('<BxH', data, address)
    assert version == 1
    position = address + 16
    messages = {}
    for _ in range(count):
        kind, length = struct.unpack_from('<HH', data, position)
        messages[kind] = position + 8
        position += 8 + length
    assert 16 not in messages, 'Unexpected object continuation'
    return messages


def generate():
    buf = io.BytesIO()
    positions = {}
    with h5py.File(buf, 'w', libver=('earliest', 'v108')) as archive:
        archive.attrs['format'] = np.bytes_('VLSI.thermal-exchange-hdf5/1')
        archive.attrs['axis_order'] = np.bytes_('y,x')
        archive.attrs['coordinates'] = np.bytes_('target frame, cell edges')
        archive.attrs['method'] = np.bytes_('rectilinear overlap, piecewise constant')
        datasets = {}
        for group in ('source', 'target'):
            grid = archive.create_group(group)
            for name, unit, rank in (
                ('x_edges_m', 'm', 1), ('y_edges_m', 'm', 1),
                ('temperature_K', 'K', 2), ('power_W', 'W', 2),
            ):
                ds = grid.create_dataset(name, shape=(1,) * rank, dtype='<f8', track_times=False)
                ds.attrs['unit'] = np.bytes_(unit)
                datasets[f'{group}/{name}'] = ds
        delta = archive['target'].create_dataset('center_delta_K', shape=(1, 1), dtype='<f8', track_times=False)
        delta.attrs['unit'] = np.bytes_('K')
        datasets['target/center_delta_K'] = delta
        translation = archive.create_dataset('translation_m', shape=(1,), dtype='<f8', track_times=False)
        translation.attrs['unit'] = np.bytes_('m')
        translation.attrs['axis_order'] = np.bytes_('x,y')
        datasets['translation_m'] = translation
        archive.flush()
        for ds in datasets.values():
            ds[...] = 0
        archive.flush()
        data = buf.getvalue()
        assert data[8] == 0 and data[13:15] == b'\x08\x08'
        assert struct.unpack_from('<Q', data, 40)[0] == len(data)
        end_of_metadata = min(ds.id.get_offset() for ds in datasets.values())
        assert end_of_metadata + 8 * len(datasets) == len(data)
        for name, ds in datasets.items():
            messages = object_messages(data, h5py.h5o.get_info(ds.id).addr)
            space, layout = messages[1], messages[8]
            assert space < layout < end_of_metadata
            assert data[space:space+3] == bytes((1, ds.ndim, 1))
            assert data[layout:layout+2] == b'\x03\x01'
            assert struct.unpack_from('<QQ', data, layout+2) == (ds.id.get_offset(), 8)
            positions[name] = [space+8, layout+2]
    return dict(header=base64.b64encode(data[:end_of_metadata]).decode(), positions=positions)


if __name__ == '__main__':
    output = Path(__file__).resolve().parents[1] / 'src' / 'thermalHdfTemplate.json'
    output.write_text(json.dumps(generate(), separators=(',', ':')) + '\n', encoding='utf-8')
