"""Exercise a clean per-user x64 installation on Windows. Skip existing installations."""
import hashlib, json, os, subprocess, sys, tempfile, time, winreg
from pathlib import Path

root=Path(__file__).resolve().parents[1]
key=r'Software\Microsoft\Windows\CurrentVersion\Uninstall\Morichill.VLSIStudio'
def location():
    try:
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER,key) as k:
            return Path(winreg.QueryValueEx(k,'InstallLocation')[0])
    except FileNotFoundError:return None
if location() is not None:raise SystemExit('Existing VLSI Studio installation. Use a clean Windows test profile.')
version=json.loads((root/'desktop/package.json').read_text())['version']
setup=root/'dist'/f'VLSI-Studio-{version}-Setup-x64.exe'
first=setup
first_version=version
previous={
    '0.74.75':'f079ef35a1395413f34379815f6499ee6972dd0d81decb6241f306faeef73112',
    '0.74.74':'66cd1f6b34017d210c9552b1c52b7b616d13ed2eba86d29935e97d1d0ea65f2c',
    '0.74.73':'b1162d791bfdf6efa738868d15bd92f07b580eb20ebed8b1b4e855bd00736c2d',
    '0.74.72':'91cb9c0c84de66c360bab9d9d1fd224b6333085b4faa21a3881968ae7ae008be',
    '0.74.71':'c2271b5d87b80256d4d300fd54e328a2bd19852767ba84c7cc5a2ef7d231438a',
    '0.74.70':'286cc294010d97734c0f47523a1cd0bd72adcc8d23d8c75f5c02e2dcbbeef68b',
    '0.74.69':'16fdc1c94a759d2b9ab41388be07a972a34da2668b630fa51de03ce143cca384',
    '0.74.68':'7d618adf2cdd3e72582df9cc4d1c7c146b1998ada6b2a2f19addc780fbbc29d2',
    '0.74.67':'c04e951c32b4e6f70076a259d12ac6e7393c7b53b818c5cc6b08213fe7570278',
    '0.74.66':'00250e83e900486a2e97103447f599723a7c1ea0f34535bd4e41c5adfb572602',
    '0.74.65':'b7dc2f3b40137138f360d5693ef30b25ca0a9f2565411e074c273bcbdbd139a3',
    '0.74.64':'df03fd454420b00800da10f22db141ec1f376809d2ed7c70f2157300e07921d0',
    '0.74.63':'52bd8d441ad41807eb0e8730eee07313ddd002853a82eae6f1509fbd5fd09262',
    '0.74.62':'b5cd3cb13854e348082ef706d561a81851a318e5c604aae63aa96dc2a8947736',
    '0.74.61':'47bf66bfb267da46c6549409c4cc1ebf45de417d5cc3ef5be9612d2d804ab516',
    '0.74.60':'357ae297aabf029501562442df5f3e5342dd4b5f242c45d5a99852329d6cb855',
    '0.74.59':'9bd2679b527455f8e499921a2367e6449b0a9d73ed8edf50b865f2e392598088',
    '0.74.58':'b82544d5ed81335f19efffdb0334f100cd7a7eeace660205c91e522d97a4078c',
    '0.74.57':'548421c514976465caad8ebe3652f49bf6201db9ab4cb597cf79d328ac7ff888',
    '0.74.56':'95d2126192f556955f01b36afe2455133c2cff8c0445434c9122da88be2b1022',
    '0.74.55':'1fef704811d5f70a393a2ba6e3f1134a44824141ec61906faf083efa9047ad18',
    '0.74.54':'fa70ec3905182cdfa92115a90c1d3989875f4f1170094b3fcf631d5df7f73591',
    '0.74.53':'153f32d1b4ab5ccce5f0b3e664c7d0d8281c27155b7756fdec65b832fae447af',
    '0.74.52':'e890a75484c0182ed95710da52782532ffa5770a52aff20f72c06232af5b7ea9',
    '0.74.51':'5f51d3d49af3dcfe22016698763735bed826a1362a7f658d9850edbbe76ed9cd',
    '0.74.50':'d3feaa1ede66ca0c2c5278af9b6a0ca72d42039f0baaf30d44d85c3bec9b3c3e',
    '0.74.49':'497190263c6bcae5b641e0733d75edf13a525ac012f81d6a6f8334224b7945e7',
    '0.74.48':'a8c3c1c3abe7aad6bbfdff9807085280f1492a4ee45bcd64572c683544ddd087',
    '0.74.47':'a0ddb8913fb40cbc96d1e7bec218500900d86f47869c90b31d1f06c3196ab757',
    '0.74.46':'d076b234ca545f5c8327b67a7d80ae0d537e174efd7964527bd8abdf2168145a',
    '0.74.45':'c7c36809e4cd2b856656ec7f33496d94f60fb1508bad042f99a9552c6cf4369b',
    '0.74.44':'503df8d8f7ec8065ab5f610a7d9ec91d1ee4fe0cb790824a10d285259a0a73c0',
    '0.74.43':'28e25477ad0363249cf383702f572fbf561f7aa6138de79fc6fb69c412aaae00',
    '0.74.42':'54a20e11fe27c4854b568a848b2b6275f58092eb35227999ba53b294be17bc3d',
    '0.74.41':'d4941008f2e1ea3bfec6c1580eb13fc9840408db3249b4d66d4abbfe1fded7eb',
    '0.74.40':'5ebe961f2422e576f9eb5fdebf0596fb57a4f9ec53e8b60ccea35f4be402e963',
    '0.74.39':'6aa39fb688ba6d78195918989788e8ce105b6ab5da0b7c680e137595c2c677f5',
    '0.74.38':'ad8f3cddde996ddf4f92982bbc6570d59ff48af98168d7335fe5ec59746ad1b8',
    '0.74.37':'f26ab1f485640412c91ff66521de6fd1ca1298c040e4e47a3b0d326c004ed28b',
    '0.74.36':'d4a5b251460d3c44e40a6156a5d5f9de83a45793f5fe63d16a192e3f9a41b8a6',
    '0.74.35':'1baab3c65dbd42498773086213444d64f9cb3bf1b4786f314ab99dc4735f09dd',
    '0.74.34':'6370b54e0f81d792de30b51dcbeb64c7e1a61bec595ecd42a4339b7b61557174',
    '0.74.33':'7ec71cbb397a1c9bca6754448d7afaff60ea3995127b08b255806d13d5316edd',
    '0.74.32':'1b26069970c324bb96b0cc3845b40e034879fd24a701fbbd40ee67d1c2e1f02d',
    '0.74.31':'39cec28834166445c4bb46d8dcc577584a76dcf37f79a9cb457e67b7a8a53e31',
    '0.74.30':'4944766685c3d0eeedeb799edef0d4d3743eca6f415cc80fd35684aef9a7f2d8',
    '0.74.29':'0fd994f8bbe13454fca967ae5c36ed9b08ca01a4ba21c527ba9ba6316df6ae12',
    '0.74.28':'9a80b5f9491fe2142ca142b5a130cd3dc337d5858c93004110ba037b80d4e3b2',
    '0.74.27':'56b3d304e2f0ba717a45098a9b823532db660ddaf76e0db7533d0a98ae52cc78',
    '0.74.26':'39c697ca5ef755197bc5050f48840b3b1164e704763b512e28ae492dd86bde76',
    '0.74.25':'ffb22dae4dcb9546a56920d2a863d7926974c8245d8c2028d66367c31d0b5897',
    '0.74.24':'92fe802c4092c4fbd446c13bcefa1bbaee4d1be2c2ca565ea8fc3e54fd1bddb2',
    '0.74.23':'c3a31d650a0d0ebbdd70b95a81c8b666c90fac687a40f529e3ba918b7c2374b6',
    '0.74.22':'c334d4b123064d1807207f08a6f2b379221f00ba965c3ac67726a89ef2647ce4',
    '0.74.21':'70e855c6f931e7bf80d1bbf032b839fe6a94219049a482d9759894cc81724825',
    '0.74.20':'7b58c305a3fe35cbd19712acbf64bf80874c05bc7a84cd301085d9ce5d071a48',
    '0.74.19':'3082481f4476992b142d6955dc4604417917e7af46373df1fbd766130f74e154',
    '0.74.18':'8000a76701a06c25d417a0da81790155d0eaff58a3f6e059ee3f9a6444698999',
    '0.74.17':'16447e50137683651998f7dc620c7d540c84abbf8d1ed03b2c92fc34b6e9d2d5',
    '0.74.16':'0f1ade13b2d76b67f34781ce1f2f083f71731040ed1a54302873a057a4ab917f',
    '0.74.15':'9623bbe746881348c9ee19f2b58d7d1224a5f6c6567566628a94800560e26a9b',
    '0.74.14':'0e272168d5891753874d80046c015107ceb7d0052f27d524748db6f8b8654e29',
    '0.74.13':'3018399cb3501fed37ee1fe63c4fc2603766118bfae70e079467f2650f2972dc',
    '0.74.12':'06f9af501dffd45e6d048ae5f0dee91497899fd6cbc9d06b6cf99d3f367a1ace',
    '0.74.11':'0a3e4ba4c6f2bcbf47d8f822718efe2be0cb5d21f755fb34a1b8696e7c55d7fd',
    '0.74.10':'240f59ac87eb5b8e3cd5170471d575a3cb671bebdf7bc13cff6d2853539c8a86',
    '0.74.9':'2e7aa902e8e380704e26bcf3115deab0ee71047808d8ae934fe1a50458f25ce3',
    '0.74.8':'c608de899b9c38c3b8c429780b184469de8e130796513334ad6e5577a005effb',
    '0.74.7':'42de205411a299e7ed65c1bf3c66f35bd8a04962b93ba52c1caacd57b921a7ee',
    '0.74.6':'70f9aa1d2aa7be0f6cf44bbb6ef8de2e11b93420aba4af665ab06dfe8123ffbc',
    '0.74.5':'00d2b01af3042f1498b4b5811f3d9b9c21fc5cd8b338ce0586510a71fc55c06d',
    '0.74.4':'38cfb18181042eb86c72a439af4cce4f6bda3dcf038191af8132a860e8694ea9',
    '0.74.3':'f6cf0a1641d713c52c8c8698c200a79c880c14aa2d4f8f4bdb9458f4392e9f24',
    '0.74.2':'ba97f772ebe31319f2491861b4dd6d39a628dee0a3689448ced5acdeea1d2e53',
    '0.74.0':'3d41db2244dce3d767274215a8e0bb624952c23260597d2b2bd44e15fa2d2ba2',
    '0.73.0':'c4c655d1e50acefc3c6f71a1461a422a44717ff260284e02ba0e99074f352d1c',
    '0.72.0':'016981d51c879ac93c777f4d09acdf913e74571196cdf079b5d1f9bd62df165f',
    '0.71.0':'3bc26bc4846ba568bca7285b5c5c647fd30943ba3c57a96651a4bd08f34e995f',
    '0.70.0':'689dc94a9bf6e8ea4f1143c77a6066a8555bbcd5022cfce28546b6a728e3b759',
    '0.69.0':'20518e1d1847e40fb150fc6da3469f135f47ad11049a6f771946dbc861846a05',
    '0.68.0':'100e657881db1453f9dcdc3bdd0498a0a7b532b66c39cc0ebc932e851e920e73',
    '0.67.0':'98bbe59799f0b421208996bc145c18dd5493d3368ab55f2a5918078a240a3c75',
    '0.66.0':'a76288853f6bb4156844fae969045e48113e686dc925740477186ece93b525ef',
    '0.65.0':'df0ba61529590eea1a3118e33916f5900fd2f1dbea6cd345e32af3a1239d5157',
    '0.64.0':'4915351a71b03ebecef3da0a5615aebddb8d6890f93f4228afee796a2ce99e9e',
    '0.63.0':'389a370f5ea6ed68163bb9c2818fc807e26505f9fee3fb9c95e8c140345fdf32',
    '0.62.0':'9bfa0d45c908322ff74a4b2c3dd7790ddf3bfeb41f6ec0170daaa78900931189',
    '0.61.0':'0c6b00d8b8119167032840eb705de2b4eece5c7a419e9595366ac06e4c16d7eb',
    '0.60.0':'1333e6395e287a3de946c3f919063137f21c4896d0127ceca4cc8a15ca193a69',
    '0.59.0':'268535800d4aa47bff239890ad5b1b108c6c2d37804e3a5500663c9966a9353f',
    '0.58.0':'46688aa2a7344bc24693ec97a69577e16d7c4a21100b7af02190234c75de6a9b',
    '0.57.0':'d2f80425baf65480469d6d5155ae4c937a5f6208b7c283f5569a2d9ded88c851',
    '0.56.0':'e700e6e303b7a4057cacadc35785e0b7e90ede6a800fb6e86b62fea8fe48f55e',
    '0.55.0':'b3c3b74102e7166a15f939f0072c2b7422d4403de01719aeb8ead2e73922d09c',
    '0.54.0':'97dafbeae7e6519aeef334af93da91c72e5b87cbe1dea3c8c37aa3b939988dca',
    '0.53.0':'b559c2e6c6061b6e84bb11ec7b1c8f0aa412b57198c9b0ce2da7fa3bb0748a7d',
    '0.52.0':'8209134d3da8b3750b55b8fa3a18fd70627c197c70082e89b8350667d5f90f48',
    '0.51.0':'6f1e8d6f8afe10327dceb2edcffb6bbc5ec37584307e8962804ad7894bb0a271',
    '0.50.0':'b741bb9a6d9aa7ff78fe982e713ab078e864a09cab061bd573f44c4e0e111079',
    '0.49.0':'9ef0d51f888963f77cca0f021bc7c91be9df783e94495fc1b9ca0db50ed9dd2c',
    '0.48.0':'ab7af0bfa6c5508a408246fdcdde0c8fbabcc88d41f1864f5bd87e2b6782aefc',
    '0.47.0':'8b7c0b38b32fbcb24e944e9529625b800d8a9eac1cbcc87fc3fbe7adeab69914',
    '0.46.0':'359e162768477122bb82854faf8617c743832be895786dc51120af1a2a3a44b8',
    '0.45.0':'425488cb6cca403a9131b7ca4670c6e425248707bfca9369dc6c13211e5d35fc',
    '0.44.0':'1823f832ecc21d01ee47b8d767892217041dfcbdb1809da5117fde88d92d0fb0',
    '0.43.0':'62b31a199ef22ede20e670134479a3d03f9d7396929047e2188fc79033c21848',
    '0.42.0':'c307d8ca2aa303135c5fc568b4b508c8cda6df6a8a25752d4946e8fc3060d755',
    '0.41.0':'c536440e00afccff823a492e92a2b0a6b99ff80f0b6c1584cc60269779d96655',
    '0.40.0':'17bf2cf2a558827ff16b8206e43e438c9f05920d94d5766595e2b3567d464db2',
    '0.39.0':'5f8fcb273e2739693f411ee90e6d05b089117c8cf31812ec29b4ef8019b7a6c2',
    '0.38.0':'53cd5a82402cbdcbbe4b2f057b113d6e3c210379ab6fae22e16886070d2ec72c',
    '0.37.0':'4d9fa18ca8293f887e9c997d7ad27d1642492110d6df6475de68e16d4320ae24',
    '0.36.0':'2f31961657ef1987bb6df2959e18cd39b5427d551d7e0a640bfe3db4cae43ebc',
    '0.35.0':'4acf6a085414d39f7c963c966f988bfb0d11ea1cc1cd860186343adb37a0d160',
    '0.34.0':'bbb55577fb77fc9742f7659399dedc769c99ad7a061fea4838f56440194af692',
    '0.33.0':'6ccc840f1619a05cc4081161d59b56afcabb208ac3eb5d316757f599d3d06a9f',
    '0.32.0':'3bc408df2bd1c018c6c3091a681eef14bf411a8cba108a76721ce743540fd115',
    '0.31.0':'3110ee54115328cb530db6c86fc392771083c996c16793d567f0dd854638de74',
    '0.30.0':'0c12f38e5b99048d8fce0d74af5d6fcc29f522af2cd9cdc16b1b82908dd62b0b',
    '0.29.0':'c53d8fa27d1512f3d0682c26f8ddbdf6ead926683e0954a08ea145baea6d82c8',
    '0.28.0':'de397a0c92c80929b136cece9f3f2bf3672ca352536b2da2105b0de1be493c92',
    '0.27.0':'3722cac72e839b4ac9a56aba593f24e0729a0344e09319499db73d7e66b1963b',
    '0.26.0':'a5f3d915695800e9a501cc7f2734bd1b1d274f5fb7332c285691cde23c2ddeab',
    '0.25.0':'339689eb7c2338754d726c4a43052217214b2762506e36a4f3f17054478a0977',
    '0.24.0':'7a54f86ca86c8ac6d15af551c3a8889c98124a41fc317e49fb106a86f843b572',
    '0.23.0':'9008d6afa858d95629204141c44070e63ac7922c5e6df89462984f45a572a1e4',
    '0.22.0':'e47ba806432ff08f6346b0c1b0863e1295c00633dc1f6eda4b467f7c1406c03e',
    '0.21.0':'999df29daad3c706402dc9956292462637d8beb2b2ca9511a39131f80be264dd',
    '0.20.0':'c71aa44d2ae82f11290efc5549d009e0d94baa477fb23c770c067b05df221005',
    '0.19.0':'9fb03189d2c95b3a812933d9ea07ab2bbd3a61831f2b73e2999d8eb4cca8b4e4',
    '0.18.0':'dab9d1e629e14d9e4474dc74033781391c11b98a5aa08324fdcfcb9a2e1be9dc',
    '0.17.0':'264c3b79c71d64af73c27d4d123e4a4a141419b5f8f81b6fc84e78fb5b5035cf',
    '0.16.0':'1f5f647c55693cb7ac4b3f201783a83966f8b5363ac80d321545cc78a8485fd4',
    '0.15.0':'d0cd48ab2822a99d74bcfb6243e6cdfce41e77c36c1c7cc2f5913e9f24f0a717',
    '0.14.0':'095bdf6e7111ce718f123c413f3d0db5d3e3c1e334686b89b7721998a2ab1ead',
    '0.13.0':'c57c0c4cdc632847248802a8ea387f228c990feb0b019bdde72d96d8da0933d9',
    '0.12.0':'eee7b2550f439545e7452189df4b0e9aa174c59bd4342012253904041256ec12',
    '0.11.0':'5eff423de286aa8ac7ebf6292296da22d808486f4883845e94df730b40e36de9',
    '0.10.0':'cd96208c8b27327d4ea896167af03377a8ad338903293d6ac392c7f5dd629a08',
    '0.9.0':'ba467ebf97d2ae2e27deabac5a41c02a7984de9240c3b622ffb8d55b79c6babf',
    '0.8.0':'f2301c456d4fbac8e03e14859bda87f8d696857a47047586ec8626017b45fd61',
    '0.7.0':'4919f1a094c6cb03ed516f1293e9327658951c36b69be3c2c2f02729fee3b213',
    '0.6.0':'46c42d000afeb1f04b9d2c9730c217f3eadded7037a51316d6aad0b062e3dc93',
    '0.5.0':'3dbdd2c376d978cc8000b3e047458be9b8fb86de57d371a6c9a4fd628c67d113',
    '0.4.0':'7122d5cec226ff852960eb548e5a5c118599c62f9b992692c46157d13b20e792',
    '0.3.0':'0f8c32c7ed1920d7027109bb82f7758de2de60a3674cc0022cb1e606e3a1615b',
}
for old,digest in previous.items():
    if os.environ.get('VLSI_TEST_UPGRADE_'+old.replace('.',''))=='1':
        first_version=old
        first=root/'dist'/f'VLSI-Studio-{old}-Setup-x64.exe'
        with first.open('rb') as f:
            assert hashlib.file_digest(f,'sha256').hexdigest()==digest
        break
def installed_version():
    with winreg.OpenKey(winreg.HKEY_CURRENT_USER,key) as k:
        return winreg.QueryValueEx(k,'DisplayVersion')[0]
def run(exe,args):
    # NSIS expects /D and _?= unquoted and last, including when the directory contains spaces.
    subprocess.run(f'"{exe}" /S {args}',check=True,timeout=150,creationflags=subprocess.CREATE_NO_WINDOW)
def wait_for_image_release(exe):
    deadline = time.monotonic() + 15
    while True:
        try:
            with exe.open('r+b'):
                return
        except FileNotFoundError:
            return
        except PermissionError:
            if time.monotonic() >= deadline:
                raise
            time.sleep(.2)
with tempfile.TemporaryDirectory(dir=root/'.analysis') as tmp:
    folder=Path(tmp)/'Тест VLSI'
    run(first,'/D='+str(folder))
    assert location()==folder,location()
    try:
        assert installed_version()==first_version
        marker=folder/'leave-this.vlsi'
        marker.write_bytes(b'user')
        run(setup,'/D='+str(folder))
        assert installed_version()==version and location()==folder
        assert marker.read_bytes()==b'user'
        assert (folder/'docs/tools/EPIDGL.md').read_bytes()==(root/'tools/EPIDGL.md').read_bytes()
        exe=folder/'VLSIStudio.exe'
        assert (folder/'resources/app/ICECREM.html').read_bytes()==(root/'ICECREM.html').read_bytes()
        flags = ['--idle'] if '--idle' in sys.argv else []
        subprocess.run(['node','tests/desktop.cjs',exe,tmp,*flags],cwd=root,check=True,timeout=120)
    finally:
        wait_for_image_release(folder/'VLSIStudio.exe')
        run(folder/'Uninstall.exe','_?='+str(folder))
    assert location() is None and marker.read_bytes()==b'user' and not (folder/'VLSIStudio.exe').exists()
print('Installation, in-place update and uninstall passed',first_version,'->',version)
